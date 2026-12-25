const assert = require('node:assert/strict');
require('reflect-metadata');
const { OrdersService } = require('../dist/modules/orders/orders.service');
const { PaymentStatus, OrderStatus } = require('../dist/common/enums/role.enum');

const previousEnvironment = process.env.NODE_ENV;
const previousDemoMode = process.env.DEMO_MODE;
const previousFlag = process.env.ENABLE_PAYMENT_SIMULATION;
let checks = 0;
async function test(name, run) {
  await run();
  checks++;
  console.log(`PASS ${name}`);
}
function fixture(depositAmount = 50000) {
  const order = {
    _id: 'demo-order', orderCode: 'GF-DEMO', userId: { toString: () => 'owner' },
    customerInfo: { phone: '0912345678' },
    pricing: { depositAmount, totalAmount: 100000 },
    paymentStatus: PaymentStatus.UNPAID, orderStatus: OrderStatus.AWAITING_CONFIRMATION, fulfillmentStatus: 'AWAITING_CONFIRMATION',
    timeline: [{ title: 'Đặt hàng', completed: true, timestamp: new Date() }, { title: 'Chờ thanh toán', completed: false }, { title: 'Bàn giao Shipper vận chuyển', completed: false, timestamp: new Date(Date.now() + 86400000) }],
  };
  let writes = 0;
  const model = {
    findOne: () => ({ exec: async () => order }),
    updateOne: (_filter, update) => ({ exec: async () => Object.assign(order, update.$set) }),
    findOneAndUpdate: (filter, update) => ({ exec: async () => {
      if (order.paymentStatus !== filter.paymentStatus) return null;
      const otp = order.demoPaymentOtp;
      if (!otp || otp.codeHash !== filter['demoPaymentOtp.codeHash'] || otp.expiresAt <= filter['demoPaymentOtp.expiresAt'].$gt) return null;
      delete order.demoPaymentOtp;
      writes++;
      Object.assign(order, update.$set);
      if (update.$push?.timeline) order.timeline.push(update.$push.timeline);
      return order;
    } }),
  };
  const service = new OrdersService(null, model, null, null, null, null);
  const pay = async (userId = 'owner', phone) => {
    const { demoCode } = await service.sendDemoPaymentOtp('GF-DEMO', userId, phone);
    return service.processDemoPayment('GF-DEMO', demoCode, userId, phone);
  };
  return { service, order, pay, writes: () => writes };
}
(async () => {
  process.env.NODE_ENV = 'development';
  delete process.env.DEMO_MODE;
  process.env.ENABLE_PAYMENT_SIMULATION = 'true';
  await test('50% deposit and full payment are determined by server pricing', async () => {
    for (const [amount, status] of [[50000, PaymentStatus.PARTIALLY_PAID_DEPOSIT_50], [100000, PaymentStatus.PAID_FULL]]) {
      const { order, pay } = fixture(amount);
      await pay(null, '0912345678');
      assert.equal(order.paymentStatus, status);
      assert.equal(order.orderStatus, OrderStatus.AWAITING_CONFIRMATION);
      assert.equal(order.fulfillmentStatus, 'AWAITING_CONFIRMATION');
      assert.equal(order.timeline.length, 4);
      assert.equal(order.timeline[1].completed, false);
      assert.equal(order.timeline[2].completed, false);
      assert.equal(order.timeline.at(-1).completed, true);
      assert.match(order.timeline.at(-1).title, /mô phỏng/);
    }
  });
  await test('payment preserves progress already recorded by admin', async () => {
    const f = fixture();
    Object.assign(f.order, { orderStatus: 'CONFIRMED', fulfillmentStatus: 'PACKAGED' });
    await f.pay();
    assert.equal(f.order.orderStatus, 'CONFIRMED');
    assert.equal(f.order.fulfillmentStatus, 'PACKAGED');
  });
  await test('retries and concurrent confirmations do not double-write', async () => {
    const f = fixture();
    const { demoCode } = await f.service.sendDemoPaymentOtp('GF-DEMO', 'owner');
    await Promise.all(Array.from({ length: 3 }, () => f.service.processDemoPayment('GF-DEMO', demoCode, 'owner')));
    await f.service.processDemoPayment('GF-DEMO', demoCode, 'owner');
    assert.deepEqual(await f.service.sendDemoPaymentOtp('GF-DEMO', 'owner'), { enabled: true, paid: true });
    assert.equal(f.writes(), 1);
    assert.equal(f.order.timeline.length, 4);
  });
  await test('missing, malformed, wrong, replaced and expired OTPs are rejected', async () => {
    const f = fixture();
    const first = (await f.service.sendDemoPaymentOtp('GF-DEMO', 'owner')).demoCode;
    assert.match(first, /^\d{6}$/);
    const wrong = first === '000000' ? '000001' : '000000';
    for (const code of [undefined, { $ne: null }, '12', wrong]) await assert.rejects(f.service.processDemoPayment('GF-DEMO', code, 'owner'), /OTP/);
    let second;
    do { second = (await f.service.sendDemoPaymentOtp('GF-DEMO', 'owner')).demoCode; } while (second === first);
    await assert.rejects(f.service.processDemoPayment('GF-DEMO', first, 'owner'), /OTP/);
    f.order.demoPaymentOtp.expiresAt = new Date(Date.now() - 1);
    await assert.rejects(f.service.processDemoPayment('GF-DEMO', second, 'owner'), /hết hạn/);
    assert.equal(f.writes(), 0);
  });
  await test('wrong guest phone cannot confirm an order', async () => {
    const f = fixture();
    await assert.rejects(f.service.sendDemoPaymentOtp('GF-DEMO', undefined, '0999999999'), /Không tìm thấy/);
    await assert.rejects(f.service.processDemoPayment('GF-DEMO', '123456', undefined, '0999999999'), /Không tìm thấy/);
    assert.equal(f.writes(), 0);
  });
  await test('cancelled, refunded, refund-pending and zero-deposit orders are rejected', async () => {
    for (const change of [{ orderStatus: 'CANCELLED' }, { paymentStatus: 'REFUNDED' }, { refundPending: true }, { pricing: { depositAmount: 0 } }]) {
      const f = fixture();
      Object.assign(f.order, change);
      await assert.rejects(f.service.sendDemoPaymentOtp('GF-DEMO', 'owner'));
      await assert.rejects(f.service.processDemoPayment('GF-DEMO', '123456', 'owner'));
      assert.equal(f.writes(), 0);
    }
  });
  await test('production without DEMO_MODE and explicit disable reject simulation', async () => {
    for (const [env, flag, demo] of [['production', 'true', 'false'], ['development', 'false', 'true'], ['production', 'false', 'true']]) {
      process.env.DEMO_MODE = demo;
      process.env.NODE_ENV = env;
      process.env.ENABLE_PAYMENT_SIMULATION = flag;
      assert.deepEqual(await fixture().service.sendDemoPaymentOtp('GF-DEMO', 'owner'), { enabled: false });
      await assert.rejects(fixture().service.processDemoPayment('GF-DEMO', '123456', 'owner'), /không khả dụng/);
    }
  });
  await test('deployed demo works with DEMO_MODE=true', async () => {
    Object.assign(process.env, { NODE_ENV: 'production', DEMO_MODE: 'true', ENABLE_PAYMENT_SIMULATION: 'true' });
    const f = fixture(100000);
    await f.pay();
    assert.equal(f.order.paymentStatus, PaymentStatus.PAID_FULL);
  });
  console.log(`${checks} payment demo checks passed`);
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => {
  if (previousEnvironment === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previousEnvironment;
  if (previousDemoMode === undefined) delete process.env.DEMO_MODE;
  else process.env.DEMO_MODE = previousDemoMode;
  if (previousFlag === undefined) delete process.env.ENABLE_PAYMENT_SIMULATION;
  else process.env.ENABLE_PAYMENT_SIMULATION = previousFlag;
});
