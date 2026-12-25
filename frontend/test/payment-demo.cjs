const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const rx = require('rxjs');
const { TestScheduler } = require('rxjs/testing');
const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/app/features/checkout/checkout.component.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, experimentalDecorators: true },
}).outputText;
function fixture(scheduler, { fail = false, enabled = true } = {}) {
  const requests = [], navigations = [];
  const order = { orderCode: 'GF-DEMO', customerInfo: { phone: '0912345678' }, paymentStatus: 'UNPAID', pricing: { depositAmount: 50000, totalAmount: 100000 } };
  const services = {
    OrderService: {
      requestDemoPaymentOtp: (code, phone) => {
        requests.push({ type: 'otp', code, phone });
        return fail ? rx.throwError(() => new Error('Offline')) : enabled ? rx.of({ enabled, paid: false, demoCode: '123456' }) : rx.of({ enabled }).pipe(rx.delay(1, scheduler));
      },
      confirmDemoPayment: (code, otp, phone) => {
        requests.push({ type: 'confirm', code, otp, phone });
        return otp === '123456' ? rx.of({ ...order, paymentStatus: 'PARTIALLY_PAID_DEPOSIT_50' }) : rx.throwError(() => ({ error: { message: 'Mã OTP không đúng' } }));
      },
      getOrderByCode: code => { requests.push({ type: 'poll', code }); return rx.of(order); },
    },
    CartService: { cart: () => null, quantitySyncPending: () => false, voucherSyncPending: () => false }, AuthService: {},
    Router: { navigate: (...args) => navigations.push(args) }, ActivatedRoute: {},
  };
  const signal = value => {
    const read = () => value;
    read.set = next => { value = next; };
    read.update = update => { value = update(value); };
    return read;
  };
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    if (name === '@angular/core') return { Component: () => target => target, inject: token => token, signal, computed: fn => fn };
    if (name === 'rxjs') return { ...rx, timer: (due, period) => rx.timer(due, period, scheduler) };
    if (name === '@angular/common' || name === '@angular/forms') return {};
    if (name.includes('cart-vouchers.component')) return { CartVouchersComponent: class {} };
    if (name.includes('greeting-card-preview.component')) return { GreetingCardPreviewComponent: class {} };
    if (name === '@angular/router') return services;
    if (name.includes('/services/')) return services;
    throw new Error(`Unexpected dependency: ${name}`);
  }, module, module.exports);
  const component = new module.exports.CheckoutComponent();
  component.pendingOrder.set(order);
  component.showPaymentModal.set(true);
  return { component, requests, navigations };
}
let count = 0;
function test(name, run) {
  const scheduler = new TestScheduler((a, b) => assert.deepEqual(a, b));
  scheduler.run(() => run(scheduler));
  count++;
  console.log(`PASS ${name}`);
}
test('payment waits for the displayed OTP and never confirms by itself', scheduler => {
  const f = fixture(scheduler);
  f.component.requestPaymentConfirmation();
  assert.equal(f.component.paymentOtpDemoCode(), '123456');
  scheduler.schedule(() => {
    assert.deepEqual(f.requests, [{ type: 'otp', code: 'GF-DEMO', phone: '0912345678' }]);
    f.component.paymentOtpCode = '123456';
    f.component.confirmDemoPayment();
    assert.deepEqual(f.requests[1], { type: 'confirm', code: 'GF-DEMO', otp: '123456', phone: '0912345678' });
    assert.deepEqual(f.navigations[0][0], ['/payment-result', 'GF-DEMO']);
    assert.equal(f.component.showPaymentModal(), false);
  }, 60000);
});
test('wrong OTP stays on the payment screen and can be corrected', scheduler => {
  const f = fixture(scheduler);
  f.component.requestPaymentConfirmation();
  f.component.paymentOtpCode = '12';
  f.component.confirmDemoPayment();
  assert.equal(f.requests.length, 1);
  f.component.paymentOtpCode = '000000';
  f.component.confirmDemoPayment();
  assert.equal(f.component.paymentError(), 'Mã OTP không đúng');
  assert.equal(f.component.showPaymentModal(), true);
  assert.equal(f.component.paymentOtpBusy(), false);
  f.component.paymentOtpCode = '123456';
  f.component.confirmDemoPayment();
  assert.equal(f.navigations.length, 1);
});
test('failure to get an OTP can be retried on the same order', scheduler => {
  const f = fixture(scheduler, { fail: true });
  f.component.requestPaymentConfirmation();
  assert.ok(f.component.paymentError());
  f.component.retryPayment();
  assert.deepEqual(f.requests.map(r => r.code), ['GF-DEMO', 'GF-DEMO']);
});
test('polls the real payment status when simulation is disabled', scheduler => {
  const f = fixture(scheduler, { enabled: false });
  f.component.requestPaymentConfirmation();
  scheduler.schedule(() => {
    assert.equal(f.component.demoPayment(), false);
    assert.equal(f.requests.filter(r => r.type === 'poll').length, 2);
    f.component.ngOnDestroy();
  }, 5002);
});
console.log(`${count} checkout demo checks passed`);
