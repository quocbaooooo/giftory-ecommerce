import { CartVouchersComponent } from '../../shared/components/cart-vouchers.component';
import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { Subscription, timer, of, catchError, exhaustMap, timeout } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { AuthService } from '../../core/services/auth.service';
import { RecipientService, Recipient, LocationOption } from '../../core/services/recipient.service';
import { GreetingCardTemplate } from '../../core/models';
import { GreetingCardPreviewComponent } from '../../shared/components/greeting-card-preview.component';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, GreetingCardPreviewComponent, CartVouchersComponent],
  template: `
    <div class="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      
      <!-- Breadcrumb -->
      <div class="flex items-center gap-2 text-xs text-slate-500 mb-6">
        <a routerLink="/" class="hover:text-[#800020]">Trang chủ</a>
        <span>/</span>
        <a routerLink="/cart" class="hover:text-[#800020]">Giỏ hàng</a>
        <span>/</span>
        <span class="text-[#2B1A1A] font-semibold">Thanh toán & Xác nhận đơn</span>
      </div>

      <!-- AF1: Invalid / Empty Cart Alert (BR-01, AF1) - Only show if NO cart items AND NO pending order -->
      @if (!hasItemsOrPendingOrder()) {
        <div class="max-w-2xl mx-auto my-12 p-8 bg-white rounded-3xl border border-rose-200 shadow-xl text-center space-y-4 animate-fade-in">
          <div class="w-16 h-16 rounded-full bg-rose-50 text-rose-500 mx-auto flex items-center justify-center">
            <span class="material-symbols-outlined text-3xl">remove_shopping_cart</span>
          </div>
          <h2 class="text-xl font-bold text-slate-900">Giỏ Hàng Không Hợp Lệ Hoặc Đang Trống</h2>
          <p class="text-xs text-slate-500 max-w-md mx-auto">
            Vui lòng kiểm tra lại sản phẩm trong giỏ hàng trước khi tiếp tục quy trình đặt hàng.
          </p>
          <div class="pt-2 flex items-center justify-center gap-3">
            <a routerLink="/cart" class="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition">
              ← Cập Nhật Giỏ Hàng
            </a>
            <a routerLink="/products" class="px-5 py-2.5 bg-[#800020] hover:bg-[#660019] text-[#FFF5E1] font-bold text-xs rounded-xl shadow-md transition">
              Khám Phá Sản Phẩm →
            </a>
          </div>
        </div>
      } @else {
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          <!-- LEFT COLUMN: SHIPPING INFO, SHIPPING METHOD & PAYMENT METHOD -->
          <div class="lg:col-span-7 flex flex-col gap-6">
            
              <section class="rounded-3xl border border-[#EBD3AE] bg-white p-6 shadow-shop-card sm:p-8">
                <div class="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3"><span class="flex h-7 w-7 items-center justify-center rounded-xl bg-[#800020] text-xs font-bold text-[#FFF5E1]">1</span><h2 class="text-lg font-bold text-[#42202E]">Thông tin người đặt</h2></div>
                <p class="mb-4 text-xs leading-relaxed text-slate-500">Hóa đơn, xác nhận thanh toán và tiến độ gửi riêng cho bạn. Giftory liên hệ bạn nếu giao quà gặp sự cố.</p>
                <fieldset [disabled]="!!pendingOrder() || isSubmitting()" class="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                  <label class="font-semibold text-slate-700">Họ tên người đặt *<input [ngModel]="directGift() ? buyerName : customerName" (ngModelChange)="directGift() ? buyerName = $event : customerName = $event" maxlength="100" autocomplete="name" class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal" /></label>
                  <label class="font-semibold text-slate-700">Số điện thoại người đặt *<input [ngModel]="directGift() ? buyerPhone : customerPhone" (ngModelChange)="directGift() ? buyerPhone = $event : customerPhone = $event" type="tel" maxlength="20" autocomplete="tel" class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal" /></label>
                  <label class="font-semibold text-slate-700 sm:col-span-2">Email nhận hóa đơn<input [ngModel]="directGift() ? buyerEmail : customerEmail" (ngModelChange)="directGift() ? buyerEmail = $event : customerEmail = $event" type="email" maxlength="254" autocomplete="email" class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal" /></label>
                </fieldset>
                @if (giftError()) { <p role="alert" class="mt-3 text-xs font-semibold text-rose-700">{{ giftError() }}</p> }
              </section>
            <section class="rounded-3xl border border-[#E6D2DA] bg-[#FCF7F9] p-5 sm:p-6">
              <label class="flex cursor-pointer items-start gap-3">
                <input type="checkbox" [ngModel]="directGift()" (ngModelChange)="setDirectGift($event)" [disabled]="!!pendingOrder() || isSubmitting()" class="mt-1 h-4 w-4 accent-[#800020]" />
                <span><strong class="block text-sm text-[#552337]">Gửi đơn hàng này làm quà tặng trực tiếp cho người khác</strong>
                  <span class="mt-1 block text-xs leading-relaxed text-[#846472]">{{ directGift() ? 'Giấu toàn bộ giá tiền · Người nhận không trả COD · Người đặt thanh toán trước 100%.' : 'Giao cho chính bạn. Giá hiển thị đầy đủ, thanh toán và hậu mãi theo quy định thông thường.' }}</span>
                </span>
              </label>
            </section>
            @if (!directGift()) {
              <section class="rounded-3xl border border-[#EBD3AE] bg-white p-6 shadow-shop-card sm:p-8">
                <div class="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3"><span class="flex h-7 w-7 items-center justify-center rounded-xl bg-[#800020] text-xs font-bold text-[#FFF5E1]">2</span><h2 class="text-lg font-bold text-[#42202E]">Thông tin giao hàng</h2></div>
                  <div class="mt-5 space-y-4 text-xs">
                    @if (authService.isAuthenticated()) {
                      <div class="space-y-3 rounded-2xl border border-[#EADFE3] bg-[#FAF8F9] p-4">
                        <label for="buyer-address" class="block font-bold text-[#42202E]">Địa chỉ giao hàng</label>
                        <select id="buyer-address" [ngModel]="buyerAddressChoice()" (ngModelChange)="selectBuyerAddress($event)" [disabled]="!!pendingOrder() || recipientSaving()" class="w-full rounded-xl border border-[#EBD3AE] bg-white px-3 py-3 text-sm">
                          <option value="profile">Địa chỉ trong hồ sơ</option>
                          @for (address of deliveryAddresses(); track address.id) { <option [value]="address.id">{{ address.address }}</option> }
                          <option value="new">+ Thêm địa chỉ mới vào hồ sơ</option>
                        </select>
                        @if (buyerAddressChoice() !== 'new') {
                          <p class="leading-relaxed text-slate-600">{{ buyerDeliveryAddress() || 'Bạn chưa có địa chỉ trong hồ sơ. Hãy thêm địa chỉ mới để giao hàng.' }}</p>
                          <button type="button" (click)="selectBuyerAddress('new')" [disabled]="!!pendingOrder()" class="font-bold text-[#800020] disabled:opacity-50">+ Thêm địa chỉ mới</button>
                          <a routerLink="/profile" fragment="delivery-addresses" class="ml-4 inline-block font-semibold text-[#800020] underline">Quản lý trong hồ sơ</a>
                        }
                        @if (recipientsLoading()) { <p role="status" class="text-slate-500">Đang tải địa chỉ đã lưu…</p> }
                        @if (recipientError()) { <p role="alert" class="text-rose-700">{{ recipientError() }} <button type="button" (click)="loadRecipients()" class="underline">Tải lại</button></p> }
                      </div>
                    }
                    @if (!authService.isAuthenticated() || buyerAddressChoice() === 'new') {
                      <ng-container *ngTemplateOutlet="deliveryAddress" />
                    } @else {
                      <label class="block font-bold text-slate-700">Ghi chú gửi xưởng chế tác / Shipper<textarea [(ngModel)]="customerNote" [disabled]="!!pendingOrder()" rows="2" class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal" placeholder="Ghi chú giao hàng…"></textarea></label>
                      @if (recipientFormError()) { <p role="alert" class="text-rose-700">{{ recipientFormError() }}</p> }
                      @if (recipientNotice()) { <p role="status" class="text-emerald-700">{{ recipientNotice() }}</p> }
                    }
                  </div>
              </section>
            }
            <ng-template #deliveryAddress>
                <div class="space-y-3">
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label for="recipient-province" class="font-bold text-slate-700 block mb-1">Tỉnh/Thành phố *</label>
                      <select id="recipient-province" [ngModel]="provinceCode" (ngModelChange)="changeProvince($event)" [disabled]="!!pendingOrder() || recipientSaving() || provincesLoading()" [class.border-rose-500]="showRecipientValidation() && !provinceCode" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-[#800020] focus:outline-none text-sm text-slate-800 disabled:bg-slate-50">
                        <option value="">{{ provincesLoading() ? 'Đang tải tỉnh/thành…' : 'Chọn tỉnh/thành phố' }}</option>
                        @for (province of provinces(); track province.code) { <option [value]="province.code">{{ province.name }}</option> }
                      </select>
                      @if (showRecipientValidation() && !provinceCode) { <p class="mt-1 text-xs font-semibold text-rose-700">Chọn tỉnh/thành phố.</p> }
                    </div>
                    <div>
                      <label for="recipient-ward" class="font-bold text-slate-700 block mb-1">Phường/Xã *</label>
                      <select id="recipient-ward" [(ngModel)]="wardCode" [disabled]="!!pendingOrder() || recipientSaving() || !provinceCode || wardsLoading()" [class.border-rose-500]="showRecipientValidation() && !wardCode" class="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-[#800020] focus:outline-none text-sm text-slate-800 disabled:bg-slate-50">
                        <option value="">{{ wardsLoading() ? 'Đang tải phường/xã…' : 'Chọn phường/xã' }}</option>
                        @for (ward of wards(); track ward.code) { <option [value]="ward.code">{{ ward.name }}</option> }
                      </select>
                      @if (showRecipientValidation() && !wardCode) { <p class="mt-1 text-xs font-semibold text-rose-700">Chọn phường/xã.</p> }
                    </div>
                  </div>
                  @if (directGift()) {
                    <label class="block font-semibold text-slate-700">Quận/Huyện (nếu địa chỉ có)
                      <input [(ngModel)]="districtName" [disabled]="!!pendingOrder()" maxlength="100" placeholder="Bổ sung quận/huyện theo địa chỉ người nhận" class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-normal" />
                    </label>
                  }
                  @if (locationError()) {
                    <p role="alert" class="text-rose-700">{{ locationError() }} <button type="button" (click)="retryLocations()" class="underline font-semibold">Thử tải lại</button></p>
                  }
                  <div>
                    <label for="recipient-street" class="font-bold text-slate-700 block mb-1">Số nhà, tên đường *</label>
                    <input id="recipient-street" [(ngModel)]="street" [disabled]="!!pendingOrder() || recipientSaving()" maxlength="200" autocomplete="address-line1" [class.border-rose-500]="showRecipientValidation() && !streetValid()" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#800020] focus:outline-none text-sm text-slate-800 disabled:bg-slate-50" placeholder="Ví dụ: 128 Đường Số 7, căn hộ A12">
                    @if (showRecipientValidation() && !streetValid()) { <p class="mt-1 text-xs font-semibold text-rose-700">Nhập số nhà và tên đường (ít nhất 3 ký tự).</p> }
                  </div>
                  @if (customerAddress) { <p class="text-slate-500"><strong>Địa chỉ giao quà:</strong> {{ customerAddress }}</p> }
                  @if (legacyAddress && !customerAddress) { <p class="text-slate-500">Địa chỉ hồ sơ: {{ legacyAddress }}. Vui lòng chọn tỉnh/thành và phường/xã để chuẩn hóa địa chỉ giao quà.</p> }
                  @if (authService.isAuthenticated()) {
                    <div class="flex flex-wrap items-center gap-3">
                      <button type="button" (click)="saveRecipient()" [disabled]="!!pendingOrder() || recipientSaving() || recipientsLoading() || !recipientValid()" class="px-4 py-2.5 rounded-xl border border-[#EBD3AE] text-[#800020] bg-[#FFF5E1] hover:bg-[#FDF0D5] font-bold disabled:opacity-50 disabled:cursor-not-allowed">{{ recipientSaving() ? 'Đang lưu…' : directGift() ? 'Lưu người nhận vào danh bạ' : 'Lưu địa chỉ cho lần sau' }}</button>
                      @if (recipientNotice()) { <span role="status" class="text-emerald-700">{{ recipientNotice() }}</span> }
                    </div>
                  }
                  @if (recipientFormError()) { <p role="alert" class="text-rose-700">{{ recipientFormError() }}</p> }
                </div>

                <div>
                  <label class="font-bold text-slate-700 block mb-1">Ghi chú gửi xưởng chế tác / Shipper</label>
                  <textarea
                    [(ngModel)]="customerNote"
                    [disabled]="!!pendingOrder()"
                    rows="2"
                    class="w-full px-3.5 py-2 rounded-xl border border-slate-300 focus:border-[#800020] focus:outline-none text-sm text-slate-800 disabled:bg-slate-50"
                    placeholder="Ví dụ: Gọi trước khi giao 15 phút, quà tặng sinh nhật nên giao đúng ngày..."
                  ></textarea>
                </div>
            </ng-template>

            @if (directGift()) {
            <!-- Section 1: Customer & Delivery Address -->
            <div class="bg-white rounded-3xl p-6 sm:p-8 shadow-shop-card border border-[#EBD3AE]">
              <div class="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
                <span class="w-7 h-7 rounded-xl bg-[#800020] text-[#FFF5E1] flex items-center justify-center font-bold text-xs">2</span>
                <h2 class="text-base sm:text-lg font-bold text-[#2B1A1A]">Thông tin người nhận quà</h2>
              </div>

              <div class="space-y-4 text-xs">
                @if (authService.isAuthenticated()) {
                  <div class="p-4 rounded-2xl bg-[#FAF8F9] border border-[#EADFE3] space-y-2">
                    <label for="saved-recipient" class="font-bold text-[#2B1A1A] block">Danh bạ người nhận</label>
                    <div class="flex gap-2 items-center">
                      <select id="saved-recipient" [ngModel]="selectedRecipientId" (ngModelChange)="selectRecipient($event)" [disabled]="!!pendingOrder() || recipientsLoading() || recipientSaving()" class="min-w-0 flex-1 px-3 py-2.5 rounded-xl border border-[#EBD3AE] bg-white text-sm text-slate-800 disabled:bg-slate-50">
                        <option value="">{{ recipientsLoading() ? 'Đang tải danh bạ…' : '+ Nhập người nhận mới' }}</option>
                        @for (recipient of giftRecipients(); track recipient.id) {
                          <option [value]="recipient.id">{{ recipient.name }} · {{ recipient.phone }} · {{ recipient.address }}</option>
                        }
                      </select>
                      @if (selectedRecipientId) {
                        <button type="button" (click)="removeRecipient()" [disabled]="!!pendingOrder() || recipientSaving()" class="text-rose-600 font-semibold p-2 disabled:opacity-50" aria-label="Xóa người nhận đã chọn khỏi danh bạ">Xóa</button>
                      }
                    </div>
                    <p class="text-slate-500">Chọn người nhận đã lưu để tự điền tên, số điện thoại và địa chỉ. <a routerLink="/profile" fragment="recipient-addresses" class="font-semibold text-[#800020] underline">Quản lý danh bạ trong hồ sơ</a></p>
                    @if (recipientError()) {
                      <p role="alert" class="text-rose-700">{{ recipientError() }} <button type="button" (click)="loadRecipients()" [disabled]="recipientsLoading()" class="underline font-semibold">Tải lại danh bạ</button></p>
                    }
                  </div>
                }
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label for="recipient-name" class="font-bold text-slate-700 block mb-1">Họ và tên người nhận *</label>
                    <input 
                      id="recipient-name" maxlength="100" autocomplete="name"
                      [(ngModel)]="customerName"
                      [disabled]="!!pendingOrder() || recipientSaving()"
                      [class.border-rose-500]="showRecipientValidation() && !recipientNameValid()"
                      class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#800020] focus:outline-none text-sm text-slate-800 disabled:bg-slate-50"
                      placeholder="Nguyễn Minh Anh"
                    >
                    @if (showRecipientValidation() && !recipientNameValid()) { <p class="mt-1 text-xs font-semibold text-rose-700">Nhập họ tên người nhận từ 2 đến 100 ký tự.</p> }
                  </div>
                  <div>
                    <label for="recipient-phone" class="font-bold text-slate-700 block mb-1">Số điện thoại liên hệ *</label>
                    <input 
                      id="recipient-phone" type="tel" maxlength="20" autocomplete="tel"
                      [(ngModel)]="customerPhone"
                      [disabled]="!!pendingOrder() || recipientSaving()"
                      [class.border-rose-500]="showRecipientValidation() && !recipientPhoneValid()"
                      class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#800020] focus:outline-none text-sm text-slate-800 disabled:bg-slate-50"
                      placeholder="0912 345 678"
                    >
                    @if (showRecipientValidation() && !recipientPhoneValid()) { <p class="mt-1 text-xs font-semibold text-rose-700">Số điện thoại cần đúng 10 số, bắt đầu bằng 0.</p> }
                  </div>
                </div>

                <ng-container *ngTemplateOutlet="deliveryAddress" />
              </div>
            </div>

            }

            @if (directGift()) {
            <section class="bg-white rounded-3xl p-6 sm:p-8 shadow-shop-card border border-[#EBD3AE] space-y-4" aria-labelledby="greeting-card-title">
              <div>
                <div class="flex items-center gap-2 border-b border-slate-100 pb-3"><span class="flex h-7 w-7 items-center justify-center rounded-xl bg-[#800020] text-xs font-bold text-[#FFF5E1]">3</span><h2 id="greeting-card-title" class="text-base sm:text-lg font-bold text-[#2B1A1A]">Thiệp chúc mừng</h2></div>
                <p class="mt-1 text-xs text-slate-500">Chọn phong cách, viết tiêu đề và lời chúc để xưởng in kèm trong gói quà.</p>
              </div>
                @if (greetingCardTemplatesLoading()) {
                  <p role="status" class="text-xs text-slate-500">Đang tải mẫu thiệp…</p>
                }
                @if (greetingCardTemplatesError()) {
                  <p role="alert" class="text-xs text-rose-700">Không tải được mẫu thiệp. <button type="button" (click)="loadGreetingCardTemplates()" class="font-semibold underline">Thử lại</button></p>
                }
                <fieldset [disabled]="!!pendingOrder() || isSubmitting()" class="space-y-3">
                  <legend class="text-xs font-bold text-slate-700 mb-2">Chọn phong cách thiệp</legend>
                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    @for (template of greetingCardTemplates(); track template.id) {
                      <label class="flex items-center gap-2 px-3 py-3 rounded-xl border cursor-pointer text-sm font-semibold" [ngClass]="greetingCardTemplateId() === template.id ? 'border-[#800020] bg-[#FFF5E1] text-[#800020]' : 'border-slate-200 text-slate-600'">
                        <input type="radio" name="greeting-card-template" [value]="template.id" [ngModel]="greetingCardTemplateId()" (ngModelChange)="greetingCardTemplateId.set($event)" class="accent-[#800020]">
                        {{ template.name }}
                      </label>
                    }
                  </div>
                  <p class="text-xs text-slate-500">Phong cách chỉ thay đổi màu sắc và họa tiết, giữ nguyên tiêu đề và lời chúc của bạn.</p>
                  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label class="text-xs font-bold text-slate-700">Người gửi trên thiệp
                      <input [ngModel]="cardSenderName" (ngModelChange)="greetingCardSenderName = $event" [disabled]="giftAnonymous" maxlength="100" class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal disabled:bg-slate-50" />
                    </label>
                    <label class="text-xs font-bold text-slate-700">Người nhận trên thiệp
                      <input [ngModel]="cardRecipientName" (ngModelChange)="greetingCardRecipientName = $event" maxlength="100" class="mt-1 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm font-normal" />
                    </label>
                  </div>
                  <label class="flex items-start gap-3 rounded-xl bg-[#FAF7F2] p-3 sm:col-span-2"><input type="checkbox" [(ngModel)]="giftAnonymous" class="mt-0.5 accent-[#800020]" /><span><strong>Gửi ẩn danh</strong><span class="mt-1 block font-normal text-slate-500">Trên thiệp và phiếu giao chỉ hiển thị người gửi là Giftory.</span></span></label>
                  <div>
                    <label for="greeting-heading" class="block text-xs font-bold text-slate-700 mb-1">Tiêu đề thiệp *</label>
                    <input id="greeting-heading" [(ngModel)]="greetingCardHeading" maxlength="80" aria-describedby="greeting-heading-help" class="w-full px-3.5 py-3 rounded-xl border border-slate-300 focus:border-[#800020] focus:outline-none text-sm" placeholder="Ví dụ: Gửi người bạn đặc biệt của mình">
                    <p id="greeting-heading-help" class="text-xs text-slate-500 mt-1">{{ greetingCardHeading.length }}/80 ký tự · Bạn có thể thay đổi dòng mở đầu trên thiệp.</p>
                  </div>
                  <div>
                    <label for="greeting-message" class="block text-xs font-bold text-slate-700 mb-1">Lời chúc trên thiệp *</label>
                    <textarea id="greeting-message" [(ngModel)]="greetingCardMessage" rows="4" [attr.maxlength]="directGift() ? 200 : 300" aria-describedby="greeting-message-help" class="w-full px-3.5 py-3 rounded-xl border border-slate-300 focus:border-[#800020] focus:outline-none text-sm" placeholder="Viết điều bạn muốn gửi gắm đến người nhận…"></textarea>
                    <p id="greeting-message-help" class="text-xs text-slate-500 mt-1">{{ greetingCardMessage.length }}/{{ directGift() ? 200 : 300 }} ký tự · Tối đa 6 dòng. Nội dung được in đúng như bạn nhập.</p>
                    @if (greetingCardError()) { <p role="alert" class="text-xs text-rose-700 mt-2">{{ greetingCardError() }}</p> }
                  </div>
                </fieldset>
                @if (selectedGreetingCardTemplate(); as template) {
                  <p class="text-xs font-bold text-slate-500">Xem trước thiệp</p>
                  <app-greeting-card-preview [templateId]="template.id" [heading]="greetingCardHeading.trim()" [message]="greetingCardMessage.trim()" [senderName]="cardSenderName" [recipientName]="cardRecipientName" />
                }
            </section>
            }

            <!-- Section 2: Shipping Method Selector (AC 4, PF Step 5-6) -->
            <div class="bg-white rounded-3xl p-6 sm:p-8 shadow-shop-card border border-[#EBD3AE]">
              <div class="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
                <span class="w-7 h-7 rounded-xl bg-[#800020] text-[#FFF5E1] flex items-center justify-center font-bold text-xs">{{ directGift() ? 4 : 3 }}</span>
                <h2 class="text-base sm:text-lg font-bold text-[#2B1A1A]">Lựa Chọn Phương Thức Giao Hàng</h2>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <!-- Standard Shipping -->
                <label 
                  class="flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all"
                  [ngClass]="selectedShippingMethod() === 'STANDARD' ? 'border-[#800020] bg-[#FCF7F9] shadow-sm' : 'border-[#E8E3E5] hover:border-[#CBA9B3] bg-white'"
                >
                  <input type="radio" name="shippingMethod" [value]="'STANDARD'" [ngModel]="selectedShippingMethod()" (ngModelChange)="changeShipping($event)" [disabled]="!!pendingOrder() || shippingSyncPending() || isSubmitting()" class="mt-1 accent-[#800020]">
                  <div>
                    <div class="font-bold text-sm text-[#2B1A1A]">Giao Tiêu Chuẩn</div>
                    <p class="text-xs text-slate-500 mt-0.5">3 - 5 ngày làm việc</p>
                    <span class="text-xs font-bold text-[#800020] mt-1 block">
                      {{ cartService.pricing().itemsTotal >= 250000 ? 'Miễn phí vận chuyển' : '30.000đ' }}
                    </span>
                  </div>
                </label>

                <!-- Express Shipping -->
                <label 
                  class="flex items-start gap-3 p-4 rounded-2xl border-2 cursor-pointer transition-all"
                  [ngClass]="selectedShippingMethod() === 'EXPRESS' ? 'border-[#800020] bg-[#FCF7F9] shadow-sm' : 'border-[#E8E3E5] hover:border-[#CBA9B3] bg-white'"
                >
                  <input type="radio" name="shippingMethod" [value]="'EXPRESS'" [ngModel]="selectedShippingMethod()" (ngModelChange)="changeShipping($event)" [disabled]="!!pendingOrder() || shippingSyncPending() || isSubmitting()" class="mt-1 accent-[#800020]">
                  <div>
                    <div class="flex items-center gap-1.5 font-bold text-sm text-[#2B1A1A]">
                      <span>Giao Hỏa Tốc</span>
                      <span class="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">2h - 48h</span>
                    </div>
                    <p class="text-xs text-slate-500 mt-0.5">Ưu tiên chế tác & bàn giao bưu tá ngay</p>
                    <span class="text-xs font-bold text-slate-800 mt-1 block">50.000đ</span>
                  </div>
                </label>
              </div>
            </div>

            <!-- Section 3: Payment Method Selector (BR-02, BR-03, BR-04, BR-07) -->
            <div class="bg-white rounded-3xl p-6 sm:p-8 shadow-shop-card border border-[#EBD3AE]">
              <div class="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
                <span class="w-7 h-7 rounded-xl bg-[#800020] text-[#FFF5E1] flex items-center justify-center font-bold text-xs">{{ directGift() ? 5 : 4 }}</span>
                <h2 class="text-base sm:text-lg font-bold text-[#2B1A1A]">Phương Thức Thanh Toán</h2>
              </div>

              <!-- Structure Notice Banner -->
              @if (directGift()) {
                <div class="mb-4 rounded-2xl border border-[#E6D2DA] bg-[#FCF7F9] p-4 text-xs leading-relaxed text-[#552337]"><strong>Người đặt thanh toán trước 100%.</strong> Người nhận không phải trả tiền. Giá được ẩn trên phiếu giao và trang dành cho người nhận. Gói quà, ruy băng và thiệp đi kèm; mẫu hộp theo lựa chọn trong giỏ.</div>
              } @else if (hasCustomItems()) {
                <div class="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-start gap-2.5">
                  <span class="material-symbols-outlined text-amber-600 text-lg shrink-0 mt-0.5">auto_awesome</span>
                  <div>
                    <strong class="font-bold block">Đơn hàng có sản phẩm Custom thiết kế riêng:</strong>
                    <span>Chọn COD chỉ cần <strong>đặt cọc 50% tiền sản phẩm Custom</strong> qua mã QR. Tiền hàng tiêu chuẩn, phần Custom còn lại và phí vận chuyển thanh toán khi nhận hàng. Chọn QR để thanh toán trước 100% tổng đơn.</span>
                  </div>
                </div>
              } @else {
                <div class="mb-4 p-3.5 rounded-2xl bg-[#F8F7F8] border border-[#E8E3E5] text-[#65545A] text-xs font-medium flex items-start gap-2.5">
                  <span class="material-symbols-outlined text-[#916976] text-lg shrink-0 mt-0.5">inventory_2</span>
                  <div>
                    <strong class="font-bold block">Đơn hàng chỉ gồm sản phẩm có sẵn:</strong>
                    <span>Chọn COD đơn hàng sẽ ở trạng thái <strong>"COD Pending"</strong> (không cần cọc trước). Chọn QR để thanh toán trước 100%.</span>
                  </div>
                </div>
              }

              <div class="space-y-4">
                <!-- Group 1: Online Payment 100% -->
                <div 
                  (click)="!pendingOrder() && (selectedPaymentMethod() === 'COD' ? selectedPaymentMethod.set('VIETQR') : null)"
                  class="p-5 rounded-2xl border-2 cursor-pointer transition-all flex flex-col gap-3.5"
                  [ngClass]="selectedPaymentMethod() !== 'COD' ? 'border-[#800020] bg-[#FCF7F9] shadow-sm' : 'border-[#E8E3E5] hover:border-[#CBA9B3] bg-white'"
                >
                  <div class="flex items-start gap-3">
                    <input type="radio" name="payGroup" [checked]="selectedPaymentMethod() !== 'COD'" [disabled]="!!pendingOrder()" class="mt-1 accent-[#800020] shrink-0">
                    <div class="flex-1 min-w-0">
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-bold text-sm text-[#2B1A1A]">Thanh Toán Trực Tuyến 100%</span>
                        <span class="px-2.5 py-0.5 rounded-full bg-[#F2E7EC] text-[#800020] text-[10px] font-bold shrink-0">Xác nhận tự động</span>
                      </div>
                      <p class="text-xs text-slate-500 mt-1 leading-snug">
                        Thanh toán toàn bộ ngay để đơn hàng được ưu tiên xử lý & giao hàng nhanh nhất.
                      </p>
                    </div>
                  </div>

                  <!-- Sub-chips: Grid layout 3 equal columns, clean design -->
                  @if (selectedPaymentMethod() !== 'COD') {
                    <div class="pt-3 border-t border-[#EBD3AE]">
                      <p class="text-[11px] font-bold text-slate-500 mb-2">Chọn kênh thanh toán:</p>
                      <div class="grid grid-cols-3 gap-2">
                        
                        <!-- VietQR Chip -->
                        <button 
                          type="button"
                          (click)="!pendingOrder() && selectedPaymentMethod.set('VIETQR'); $event.stopPropagation()"
                          class="py-2.5 px-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                          [ngClass]="selectedPaymentMethod() === 'VIETQR' ? 'bg-[#800020] text-[#FFF5E1] border-[#800020]' : 'bg-white text-slate-700 border-slate-200 hover:border-[#EBD3AE]'"
                        >
                          <span class="material-symbols-outlined text-[16px]">qr_code_2</span>
                          <span class="truncate">VietQR</span>
                        </button>

                        <!-- MoMo Chip -->
                        <button 
                          type="button"
                          (click)="!pendingOrder() && selectedPaymentMethod.set('MOMO'); $event.stopPropagation()"
                          class="py-2.5 px-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                          [ngClass]="selectedPaymentMethod() === 'MOMO' ? 'bg-pink-600 text-white border-pink-600' : 'bg-white text-slate-700 border-slate-200 hover:border-pink-300'"
                        >
                          <span class="material-symbols-outlined text-[16px]">account_balance_wallet</span>
                          <span class="truncate">Ví MoMo</span>
                        </button>

                        <!-- VNPAY Chip -->
                        <button 
                          type="button"
                          (click)="!pendingOrder() && selectedPaymentMethod.set('VNPAY'); $event.stopPropagation()"
                          class="py-2.5 px-2 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                          [ngClass]="selectedPaymentMethod() === 'VNPAY' ? 'bg-[#800020] text-[#FFF5E1] border-[#800020]' : 'bg-white text-slate-700 border-slate-200 hover:border-[#EBD3AE]'"
                        >
                          <span class="material-symbols-outlined text-[16px]">credit_card</span>
                          <span class="truncate">VNPAY / ATM</span>
                        </button>

                      </div>
                    </div>
                  }
                </div>

                <!-- Group 2: COD -->
                @if (!directGift()) {
                <div 
                  (click)="!pendingOrder() && selectedPaymentMethod.set('COD')"
                  class="p-5 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-3"
                  [ngClass]="selectedPaymentMethod() === 'COD' ? 'border-[#800020] bg-[#FCF7F9] shadow-sm' : 'border-[#E8E3E5] hover:border-[#CBA9B3] bg-white'"
                >
                  <input type="radio" name="payGroup" [checked]="selectedPaymentMethod() === 'COD'" [disabled]="!!pendingOrder()" class="mt-1 accent-[#800020] shrink-0">
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-bold text-sm text-[#2B1A1A]">COD - Thanh toán khi nhận hàng</span>
                      <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full shrink-0" [ngClass]="hasCustomItems() ? 'bg-amber-100 text-amber-800' : 'bg-[#F2E7EC] text-[#800020]'">
                        {{ hasCustomItems() ? 'Cọc 50% tiền Custom' : 'COD Pending (0đ cọc)' }}
                      </span>
                    </div>
                    <p class="text-xs text-slate-500 mt-1 leading-snug">
                      {{ hasCustomItems() ? 'Chỉ cọc 50% tiền sản phẩm Custom qua QR sau khi xác nhận. Toàn bộ phần còn lại của đơn hàng thanh toán khi nhận hàng.' : 'Đơn sản phẩm sẵn: Ghi nhận trạng thái COD Pending, thanh toán 100% cho bưu tá khi nhận hàng.' }}
                    </p>
                  </div>
                </div>
                }
              </div>
            </div>
          </div>

          <!-- RIGHT COLUMN: ORDER SUMMARY & SUBMIT -->
          <div class="lg:col-span-5 flex flex-col gap-6 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
            <div class="bg-white rounded-3xl p-6 sm:p-8 shadow-shop-card border border-[#EBD3AE] flex flex-col gap-5">
              <div class="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 class="font-bold text-lg text-[#2B1A1A]">Tóm Tắt Đơn Hàng ({{ displayItems().length }} món)</h3>
                  @if (isBuyNowMode()) {
                    <span class="inline-flex items-center gap-1 text-[11px] font-bold text-[#800020] mt-0.5">
                      <span class="material-symbols-outlined text-[14px]">bolt</span>
                      Mua ngay độc lập • Không gộp giỏ hàng
                    </span>
                  }
                </div>
                @if (pendingOrder()) {
                  <span class="px-2.5 py-0.5 rounded-full bg-[#FFF5E1] text-[#800020] border border-[#EBD3AE] text-xs font-mono font-bold">
                    #{{ pendingOrder().orderCode }}
                  </span>
                }
              </div>

              <!-- Item Mini List (Uses displayItems computed signal to never flash empty) -->
              <div class="space-y-3 max-h-60 overflow-y-auto pr-1">
                @for (item of displayItems(); track $index) {
                  <div class="flex items-center gap-3 text-xs">
                    <img 
                  [src]="item.customDetails?.previewImage || (item.productId?.images && item.productId.images[0]) || item.productImage || 'https://placehold.co/100'"
                      class="w-12 h-12 rounded-xl object-cover border border-slate-100 shrink-0"
                    >
                    <div class="flex-1 min-w-0">
                      <div class="font-semibold text-slate-800 truncate">{{ item.productId?.name || item.productName }}</div>
                      <div class="text-[11px] text-slate-400 flex items-center gap-1.5">SL: {{ item.quantity }} <span *ngIf="item.isCustom" class="px-1.5 py-0.5 rounded-full bg-[#FFF5E1] text-[#800020] border border-[#EBD3AE] font-bold">Thiết kế riêng</span><span *ngIf="!item.isCustom" class="text-slate-400">• Có sẵn</span></div>
                    </div>
                    <span class="font-bold text-[#2B1A1A]">{{ ((item.price || item.unitPrice) * item.quantity) | number:'1.0-0' }}đ</span>
                  </div>
                }
              </div>

              @if (!pendingOrder() && !isBuyNowMode()) { <app-cart-vouchers /> }
              @if (!isBuyNowMode() && cartService.cart()?.packaging; as plan) {
                @if (plan.boxCount || plan.valid === false) {
                  <section class="rounded-xl border border-[#E8D7DD] bg-[#FCF7F9] p-3 text-xs"><h4 class="font-bold text-[#800020]">Đóng gói quà tặng · {{ plan.boxCount || 0 }} hộp</h4>@for (box of plan.boxes || []; track $index) { <p class="mt-2 text-slate-600">{{ box.name }} · Size {{ box.size }} × {{ box.quantity }}</p> }@if (plan.valid === false) { <p role="alert" class="mt-2 text-rose-700">{{ plan.notice }}</p> }<a routerLink="/cart" class="mt-2 inline-block font-semibold text-[#800020] underline">Chỉnh sửa đóng gói</a></section>
                }
              }

              @if (shippingSyncPending()) { <p role="status" class="text-xs text-[#800020]">Đang cập nhật giao hàng…</p> }
              <!-- Dynamic Calculated Pricing Breakdown -->
              <div class="flex flex-col gap-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
                <div class="flex items-center justify-between">
                  <span>Tổng tiền hàng:</span>
                  <span class="font-bold text-slate-800">{{ displayPricing().itemsTotal | number:'1.0-0' }}đ</span>
                </div>



                @if ((displayPricing().giftWrapFee || 0) > 0) {
                  <div class="flex items-center justify-between text-[#800020]"><span>Phí hộp quà:</span><strong>{{ displayPricing().giftWrapFee | number:'1.0-0' }}đ</strong></div>
                }

                <div class="flex items-center justify-between">
                  <span>Phí vận chuyển ({{ selectedShippingMethod() === 'EXPRESS' ? 'Hỏa Tốc' : 'Tiêu Chuẩn' }}):</span>
                  <span class="font-semibold text-slate-800">{{ (displayPricing().baseShippingFee ?? displayPricing().shippingFee) === 0 ? 'Miễn phí' : (((displayPricing().baseShippingFee ?? displayPricing().shippingFee) | number:'1.0-0') + 'đ') }}</span>
                </div>

                @if ((displayPricing().shippingDiscount || 0) > 0) {
                  <div class="flex items-center justify-between text-[#800020]"><span>Ưu đãi vận chuyển:</span><strong>-{{ displayPricing().shippingDiscount | number:'1.0-0' }}đ</strong></div>
                }
                @if (displayPricing().voucherDiscount > 0) {
                  <div class="flex items-center justify-between text-[#800020]">
                    <span>Voucher giảm giá:</span>
                    <span class="font-bold">-{{ displayPricing().voucherDiscount | number:'1.0-0' }}đ</span>
                  </div>
                }

                <div class="flex items-center justify-between pt-2 border-t border-slate-100 text-base font-bold text-[#2B1A1A]">
                  <span>Tổng thanh toán đơn hàng:</span>
                  <span>{{ displayPricing().totalAmount | number:'1.0-0' }}đ</span>
                </div>
              </div>

              @if (orderError()) { <p role="alert" class="text-sm text-rose-700">{{ orderError() }}</p> }
              <!-- Deposit / Payment Box -->
              <div class="p-4 rounded-2xl bg-[#FFFBF2] border border-[#EBD3AE] flex flex-col gap-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-xs font-bold text-[#800020]">
                    {{ displayPricing().depositAmount === 0 ? 'THANH TOÁN TRƯỚC:' : (displayPricing().depositAmount < displayPricing().totalAmount ? 'TIỀN CỌC (50% TIỀN CUSTOM):' : 'THANH TOÁN TRỰC TUYẾN (100%):') }}
                  </span>
                  <span class="text-xl font-extrabold text-[#800020]">
                    {{ displayPricing().depositAmount | number:'1.0-0' }}đ
                  </span>
                </div>

                @if (displayPricing().depositAmount === 0) {
                  <div class="text-xs text-emerald-700 font-bold pt-1 border-t border-[#EBD3AE] flex items-center gap-1">
                    <span class="material-symbols-outlined text-sm">check_circle</span>
                    <span>Không yêu cầu cọc trước. Thanh toán 100% COD khi nhận hàng.</span>
                  </div>
                } @else if (displayPricing().depositAmount < displayPricing().totalAmount) {
                  <div class="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-[#EBD3AE]">
                    <span>Còn lại thanh toán COD khi nhận hàng:</span>
                    <span class="font-bold text-[#2B1A1A]">{{ (displayPricing().totalAmount - displayPricing().depositAmount) | number:'1.0-0' }}đ</span>
                  </div>
                }
              </div>

              <!-- Submit Button / Re-open Payment Modal Button -->
              @if (!pendingOrder()) {
                <button 
                  (click)="submitOrder()"
                  [disabled]="isSubmitting() || shippingSyncPending() || cartService.quantitySyncPending() || cartService.voucherSyncPending() || cartService.packagingSyncPending() || cartService.cart()?.packaging?.valid === false"
                  class="w-full py-4 px-4 bg-[#800020] hover:bg-[#660019] disabled:opacity-50 text-[#FFF5E1] rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#800020]/20 transition-all active:scale-95 cursor-pointer"
                >
                  @if (isSubmitting()) {
                    <div class="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Đang khởi tạo đơn hàng...</span>
                  } @else {
                    <span class="material-symbols-outlined text-[20px]">shopping_bag</span>
                    <span>{{ calculatedDepositAmount() > 0 ? 'Xác Nhận Đặt Hàng & Thanh Toán QR' : 'Xác Nhận Đặt Hàng COD' }}</span>
                  }
                </button>
              } @else {
                <button 
                  (click)="showPaymentModal.set(true)"
                  class="w-full py-4 px-4 bg-[#800020] hover:bg-[#660019] text-[#FFF5E1] rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#800020]/20 transition-all active:scale-95 cursor-pointer"
                >
                  <span class="material-symbols-outlined text-[20px]">qr_code_2</span>
                  <span>Mở Lại Mã QR Thanh Toán VietQR</span>
                </button>
              }

              <div class="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                <span class="material-symbols-outlined text-[15px]">lock</span>
                <span>Bảo mật chuẩn PCI-DSS mã hóa 256-bit</span>
              </div>
            </div>
          </div>

        </div>
      }

      @if (showGuestOtpModal()) {
        <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="guest-cod-otp-title" class="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl border border-[#EBD3AE] space-y-5">
            <div class="text-center space-y-2">
              <div class="w-12 h-12 rounded-2xl bg-[#FFF5E1] text-[#800020] border border-[#EBD3AE] flex items-center justify-center mx-auto"><span class="material-symbols-outlined text-2xl">phonelink_lock</span></div>
              <h2 id="guest-cod-otp-title" class="text-lg font-extrabold text-slate-900">Xác minh số điện thoại</h2>
              <p class="text-xs text-slate-600">@if (guestOtpDemoCode()) { Mã OTP mô phỏng dành cho đồ án: } @else { Giftory đã gửi OTP đến <b>{{ normalizedCustomerPhone() }}</b>. } Mã có hiệu lực 1 phút. Đơn hàng chỉ được tạo sau khi xác minh thành công.</p>
              @if (guestOtpDemoCode()) { <p class="rounded-xl bg-amber-50 px-4 py-3 text-center text-sm font-extrabold tracking-widest text-[#800020]">{{ guestOtpDemoCode() }}</p> }
            </div>
            <label class="block text-xs font-bold text-slate-700">Mã OTP 6 chữ số
              <input [(ngModel)]="guestOtpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" class="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-xl tracking-[0.5em] font-bold focus:border-[#800020] focus:outline-none" [disabled]="guestOtpBusy() || guestOtpSeconds() === 0" />
            </label>
            @if (guestOtpError()) { <p role="alert" class="text-xs text-rose-700">{{ guestOtpError() }}</p> }
            <div class="flex items-center justify-between text-[11px] text-slate-500">
              <span>{{ guestOtpSeconds() > 0 ? 'Mã còn hiệu lực: ' + guestOtpSeconds() + ' giây' : 'Mã OTP đã hết hạn' }}</span>
              <span>Còn {{ guestOtpAttemptsRemaining() }}/5 lượt xác minh</span>
            </div>
            <div class="flex flex-col gap-2">
              <button type="button" (click)="verifyGuestCodOtp()" [disabled]="guestOtpBusy() || guestOtpSeconds() === 0 || !guestOtpCodeValid()" class="w-full rounded-xl bg-[#800020] px-4 py-3 text-sm font-bold text-[#FFF5E1] disabled:opacity-50">
                {{ guestOtpBusy() ? 'Đang xác minh…' : 'Xác minh và đặt hàng COD' }}
              </button>
              <button type="button" (click)="resendGuestCodOtp()" [disabled]="guestOtpBusy() || guestOtpAttemptsRemaining() <= 0 || guestOtpResendsRemaining() <= 0" class="w-full rounded-xl border border-[#EBD3AE] px-4 py-2.5 text-xs font-bold text-[#800020] disabled:opacity-40">
                Gửi mã mới @if (guestOtpResendsRemaining() >= 0) { (còn {{ guestOtpResendsRemaining() }} lượt gửi) }
              </button>
              <button type="button" (click)="cancelGuestCodOtp()" [disabled]="guestOtpBusy()" class="w-full rounded-xl px-4 py-2 text-xs font-semibold text-slate-500">Dừng xác minh</button>
            </div>
          </section>
        </div>
      }

      <!-- PAYMENT GATEWAY VIETQR MODAL (BR-05, BR-06, AF2, AF4, EF1) -->
      @if (showPaymentModal() && pendingOrder()) {
        <div class="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div class="bg-white rounded-3xl max-w-lg w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 sm:p-8 shadow-2xl border border-[#EBD3AE] space-y-6 relative">
            
            <!-- Top Header -->
            <div class="text-center space-y-2">
              <div class="w-12 h-12 rounded-2xl bg-[#FFF5E1] text-[#800020] border border-[#EBD3AE] flex items-center justify-center mx-auto shadow-inner">
                <span class="material-symbols-outlined text-2xl">qr_code_2</span>
              </div>
              <h3 class="text-xl font-bold text-slate-900">Cổng Thanh Toán Trực Tuyến VietQR</h3>
              <p class="text-xs text-slate-500">
                Mã đơn hàng: <strong class="text-slate-800 font-mono">#{{ pendingOrder().orderCode }}</strong>
              </p>
              @if (demoPayment()) {
                <p class="text-xs font-semibold text-amber-800 bg-amber-50 rounded-xl p-3">Thanh toán mô phỏng cho đồ án. Không chuyển tiền thật. Nhập mã OTP bên dưới để xác nhận.</p>
              }
            </div>

            <!-- Payment Failure Error Alert -->
            @if (paymentError()) {
              <div role="alert" class="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-start gap-2.5 animate-fade-in">
                <span class="material-symbols-outlined text-rose-500 text-lg shrink-0 mt-0.5">error</span>
                <div class="flex-1">
                  <strong class="font-bold block">Thanh toán chưa thành công</strong>
                  <span>{{ paymentError() }}</span>
                </div>
              </div>
            }

            @if (qrImageFailed()) {
              <p role="alert" class="text-xs text-rose-700">{{ demoPayment() ? 'Không tải được mã QR minh họa. Bạn vẫn có thể nhập mã OTP để xác nhận.' : 'Không tải được mã QR. Bạn có thể chuyển khoản theo thông tin bên dưới hoặc thử lại.' }}</p>
            }
            @if (demoPayment() !== null) {
            <!-- QR Code Section -->
            <div class="bg-[#FFFBF2] rounded-2xl p-5 border border-[#EBD3AE] text-center space-y-4">
              <div class="bg-white p-3 rounded-2xl inline-block shadow-md">
                <img 
                  [hidden]="qrImageFailed()"
                  [src]="demoPayment() ? 'https://api.qrserver.com/v1/create-qr-code/?size=208x208&data=GIFTORY-DEMO-' + pendingOrder().orderCode + '&v=' + qrVersion() : 'https://img.vietqr.io/image/MB-0988889999-compact2.png?amount=' + pendingOrder().pricing.depositAmount + '&addInfo=' + pendingOrder().orderCode + '&accountName=GIFTORY%20STUDIO&v=' + qrVersion()"
                  alt="VietQR Code"
                  class="w-52 h-52 object-contain mx-auto rounded-xl"
                  (error)="onQrImageError($event)"
                />
              </div>

              <div class="text-xs space-y-1">
                <p class="font-bold text-[#800020] text-base">
                  {{ pendingOrder().pricing.depositAmount | number:'1.0-0' }}đ
                </p>
                @if (demoPayment()) {
                  <p class="text-slate-500">Mã QR minh họa • Không phát sinh giao dịch thực</p>
                } @else {
                  <p class="text-slate-600 font-semibold">Ngân hàng: MB Bank • STK: 0988889999</p>
                  <p class="text-slate-500">Chủ tài khoản: <strong>GIFTORY STUDIO CO., LTD</strong></p>
                  <p class="text-slate-500 font-mono font-bold">Nội dung CK: {{ pendingOrder().orderCode }}</p>
                }
              </div>
            </div>
            }

            @if (paymentOtpDemoCode()) {
            <form class="space-y-3" (ngSubmit)="confirmDemoPayment()">
              <p class="text-center text-xs text-slate-600">Mã OTP mô phỏng dành cho đồ án (hiệu lực 5 phút):</p>
              <p class="rounded-xl bg-amber-50 px-4 py-3 text-center text-lg font-extrabold tracking-widest text-[#800020]">{{ paymentOtpDemoCode() }}</p>
              <label class="block text-xs font-bold text-slate-700">Nhập mã OTP 6 chữ số
                <input name="paymentOtp" [(ngModel)]="paymentOtpCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" class="mt-1 w-full rounded-xl border border-slate-300 px-4 py-3 text-center text-xl tracking-[0.5em] font-bold focus:border-[#800020] focus:outline-none" [disabled]="paymentOtpBusy()" />
              </label>
              <button type="submit" [disabled]="paymentOtpBusy() || !paymentOtpCodeValid()" class="w-full rounded-xl bg-[#800020] px-4 py-3 text-sm font-bold text-[#FFF5E1] disabled:opacity-50">{{ paymentOtpBusy() ? 'Đang xác nhận…' : 'Xác nhận thanh toán' }}</button>
              <button type="button" (click)="retryPayment()" [disabled]="paymentOtpBusy()" class="w-full rounded-xl border border-[#EBD3AE] px-4 py-2.5 text-xs font-bold text-[#800020] disabled:opacity-40">Lấy mã mới</button>
            </form>
            } @else {
            <div class="space-y-3 text-center" role="status" aria-live="polite">
              @if (!paymentError()) {
              <div class="flex items-center justify-center gap-2 text-sm font-semibold text-[#800020]">
                <span class="w-4 h-4 border-2 border-[#EBD3AE] border-t-[#800020] rounded-full animate-spin" aria-hidden="true"></span>
                <span>{{ demoPayment() === false ? 'Đang chờ hệ thống xác nhận thanh toán' : 'Đang lấy mã OTP…' }}</span>
              </div>
              @if (demoPayment() === false) { <p class="text-xs text-slate-500">Quét mã QR bằng ứng dụng ngân hàng. Trang sẽ tự chuyển sang kết quả khi Giftory xác nhận đã nhận tiền.</p> }
              }
              @if (paymentError()) {
                <button type="button" (click)="retryPayment()" class="w-full py-3 px-4 bg-[#800020] hover:bg-[#660019] text-[#FFF5E1] font-bold text-sm rounded-xl">
                  Thử thanh toán lại
                </button>
                @if (demoPayment() === false) { <p class="text-xs text-slate-500">Nếu đã chuyển tiền, vui lòng không chuyển thêm. Hệ thống vẫn tiếp tục kiểm tra giao dịch cho đơn hàng này.</p> }
              }
            </div>
            }

          </div>
        </div>
      }

    </div>
  `
})
export class CheckoutComponent implements OnInit, OnDestroy {
  // null until the backend says whether this deployment simulates payments.
  demoPayment = signal<boolean | null>(null);
  paymentOtpDemoCode = signal('');
  paymentOtpBusy = signal(false);
  paymentOtpCode = '';
  cartService = inject(CartService);
  authService = inject(AuthService);
  private orderService = inject(OrderService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private recipientService = inject(RecipientService);
  private readonly pageSubscriptions = new Subscription();
  private wardsSubscription?: Subscription;
  directGift = signal(false);
  buyerName = '';
  buyerPhone = '';
  buyerEmail = '';
  giftAnonymous = false;
  districtName = '';
  giftError = signal('');
  private selfDelivery: any = null;
  includeGreetingCard = computed(() => this.directGift());
  greetingCardTemplateId = signal('BIRTHDAY');
  greetingCardHeading = 'Gửi bạn thật nhiều yêu thương';
  greetingCardMessage = '';
  greetingCardSenderName: string | null = null;
  greetingCardRecipientName: string | null = null;
  get cardSenderName(): string { return this.giftAnonymous ? 'Giftory' : (this.greetingCardSenderName ?? this.buyerName).trim(); }
  get cardRecipientName(): string { return (this.greetingCardRecipientName ?? this.customerName).trim(); }
  greetingCardTemplates = signal<GreetingCardTemplate[]>([]);
  greetingCardTemplatesLoading = signal(false);
  greetingCardTemplatesError = signal(false);
  greetingCardError = signal<string | null>(null);
  selectedGreetingCardTemplate = computed(() => this.greetingCardTemplates().find(item => item.id === this.greetingCardTemplateId()));

  customerName: string = '';
  customerPhone: string = '';
  customerEmail: string = '';
  provinceCode = '';
  wardCode = '';
  street = '';
  legacyAddress = '';
  selectedRecipientId = '';
  recipients = signal<Recipient[]>([]);
  provinces = signal<LocationOption[]>([]);
  wards = signal<LocationOption[]>([]);
  recipientsLoading = signal(false);
  provincesLoading = signal(false);
  wardsLoading = signal(false);
  recipientSaving = signal(false);
  recipientError = signal<string | null>(null);
  recipientNotice = signal<string | null>(null);
  recipientFormError = signal<string | null>(null);
  showRecipientValidation = signal(false);
  locationError = signal<string | null>(null);

  deliveryAddresses = computed(() => this.recipients().filter(item => item.purpose === 'DELIVERY'));
  giftRecipients = computed(() => this.recipients().filter(item => item.purpose !== 'DELIVERY'));
  buyerAddressChoice = signal('profile');
  profileDeliveryAddress(): string {
    const address = this.authService.currentUser?.()?.address;
    if (!address) return '';
    const street = (address.detailAddress || address.street || '').trim();
    return street && address.city?.trim() ? [street, address.ward, address.district, address.city].filter(Boolean).join(', ') : '';
  }
  buyerDeliveryAddress(): string {
    return this.buyerAddressChoice() === 'profile' ? this.profileDeliveryAddress() : this.deliveryAddresses().find(item => item.id === this.buyerAddressChoice())?.address || '';
  }
  usesSavedBuyerAddress(): boolean {
    return !this.directGift() && this.authService.isAuthenticated() && this.buyerAddressChoice() !== 'new' && !!this.buyerDeliveryAddress();
  }
  selectBuyerAddress(choice: string): void {
    if (this.pendingOrder() || this.recipientSaving()) return;
    this.buyerAddressChoice.set(choice);
    this.recipientFormError.set(null); this.recipientNotice.set(null); this.showRecipientValidation.set(false);
    if (choice === 'new') {
      this.selectedRecipientId = ''; this.street = ''; this.legacyAddress = ''; this.changeProvince('');
    }
  }
  get customerAddress(): string {
    if (this.usesSavedBuyerAddress()) return this.buyerDeliveryAddress();
    const province = this.provinces().find(item => item.code === this.provinceCode);
    const ward = this.wards().find(item => item.code === this.wardCode);
    return province && ward && this.street.trim() ? `${this.street.trim().replace(/\s+/g, ' ')}, ${ward.name}, ${province.name}` : '';
  }
  customerNote: string = '';

  selectedShippingMethod = signal<'STANDARD' | 'EXPRESS'>(this.cartService.cart()?.shippingMethod || 'STANDARD');
  shippingSyncPending = signal(false);
  changeShipping(method: 'STANDARD' | 'EXPRESS') {
    if (this.shippingSyncPending() || this.pendingOrder() || this.isSubmitting() || method === this.selectedShippingMethod()) return;
    this.selectedShippingMethod.set(method);
    if (this.isBuyNowMode()) return;
    this.shippingSyncPending.set(true);
    this.cartService.setShippingMethod(method).subscribe({
      next: () => this.shippingSyncPending.set(false),
      error: () => {
        this.shippingSyncPending.set(false);
        this.selectedShippingMethod.set(this.cartService.cart()?.shippingMethod || 'STANDARD');
        this.cartService.notify('Không đổi được giao hàng. Vui lòng thử lại.');
      }
    });
  }
  selectedPaymentMethod = signal<'VIETQR' | 'MOMO' | 'VNPAY' | 'COD'>(this.cartService.cart()?.paymentMode === 'FULL_PAYMENT' ? 'VIETQR' : 'COD');
  
  isSubmitting = signal<boolean>(false);
  orderError = signal('');
  showGuestOtpModal = signal(false);
  guestOtpChallengeId = signal('');
  guestOtpDemoCode = signal('');
  guestOtpVerified = signal(false);
  guestOtpAttemptsRemaining = signal(5);
  guestOtpResendsRemaining = signal(4);
  guestOtpSeconds = signal(60);
  guestOtpError = signal('');
  guestOtpBusy = signal(false);
  guestOtpCode = '';
  showPaymentModal = signal<boolean>(false);
  pendingOrder = signal<any>(null);
  paymentError = signal<string | null>(null);
  private paymentPolling?: Subscription;
  private guestOtpCountdown?: Subscription;
  private paymentWaitStarted = 0;
  qrImageFailed = signal(false);
  qrVersion = signal(0);

  isBuyNowQuery = signal<boolean>(false);

  // Check if current flow is independent "Buy Now" (not merging with existing cart)
  isBuyNowMode = computed(() => {
    return (this.isBuyNowQuery() || this.route.snapshot.queryParamMap.get('buyNow') === '1') && !!this.cartService.buyNowItem();
  });

  // Check if cart has items OR if a Buy Now item is present OR if an order is being paid
  hasItemsOrPendingOrder = computed(() => {
    if (this.pendingOrder()) return true;
    if (this.isBuyNowMode()) return !!this.cartService.buyNowItem();
    return this.cartService.itemsCount() > 0;
  });

  // Use the same item classification as order creation.
  hasCustomItems = computed(() => {
    if (this.pendingOrder()) {
      return this.pendingOrder().items.some((item: any) => item.isCustom);
    }
    if (this.isBuyNowMode()) {
      const item = this.cartService.buyNowItem();
      return !!item?.isCustom;
    }
    return this.cartService.items().some(item => !!item.isCustom);
  });

  // Calculate dynamic shipping fee
  calculatedShippingFee = computed(() => {
    if (this.pendingOrder()) {
      return this.pendingOrder().pricing.shippingFee;
    }
    const total = this.isBuyNowMode()
      ? ((this.cartService.buyNowItem()?.price || 0) * (this.cartService.buyNowItem()?.quantity || 1))
      : this.cartService.pricing().itemsTotal;
    const base = total === 0 ? 0 : this.selectedShippingMethod() === 'EXPRESS' ? 50000 : total >= 250000 ? 0 : 30000;
    const voucher = !this.isBuyNowMode() ? this.cartService.cart()?.appliedVoucher : null;
    const discount = voucher?.discountType === 'FREESHIP' && total >= voucher.minOrderValue
      ? Math.min(base, voucher.discountValue, voucher.maxDiscount || Infinity) : 0;
    return base - discount;
  });

  // Dynamic Display Items (Switches seamlessly to pendingOrder or BuyNow item)
  displayItems = computed(() => {
    if (this.pendingOrder()) {
      return this.pendingOrder().items;
    }
    if (this.isBuyNowMode()) {
      const bn = this.cartService.buyNowItem();
      return bn ? [bn] : [];
    }
    return this.cartService.items();
  });

  // Dynamic Display Pricing (Switches seamlessly to pendingOrder or BuyNow pricing)
  displayPricing = computed(() => {
    if (this.pendingOrder()) {
      return this.pendingOrder().pricing;
    }
    const total = this.calculatedTotalAmount();
    const deposit = this.calculatedDepositAmount();
    const itemsTotal = this.isBuyNowMode()
      ? ((this.cartService.buyNowItem()?.price || 0) * (this.cartService.buyNowItem()?.quantity || 1))
      : this.cartService.pricing().itemsTotal;
    const voucherDiscount = this.isBuyNowMode() ? 0 : this.cartService.pricing().voucherDiscount;
    return {
      itemsTotal,
      voucherDiscount,
      giftWrapFee: this.isBuyNowMode() ? 0 : (this.cartService.pricing().giftWrapFee || 0),
      shippingFee: this.calculatedShippingFee(),
      baseShippingFee: this.isBuyNowMode() ? this.calculatedShippingFee() : (this.cartService.pricing().baseShippingFee ?? this.calculatedShippingFee()),
      shippingDiscount: this.isBuyNowMode() ? 0 : (this.cartService.pricing().shippingDiscount || 0),
      totalAmount: total,
      depositAmount: deposit,
      remainingCodAmount: Math.max(0, total - deposit)
    };
  });

  // Calculate total order amount dynamically
  calculatedTotalAmount = computed(() => {
    if (this.pendingOrder()) {
      return this.pendingOrder().pricing.totalAmount;
    }
    const itemsTotal = this.isBuyNowMode()
      ? ((this.cartService.buyNowItem()?.price || 0) * (this.cartService.buyNowItem()?.quantity || 1))
      : this.cartService.pricing().itemsTotal;
    const voucherDiscount = this.isBuyNowMode() ? 0 : this.cartService.pricing().voucherDiscount;
    const shipping = this.calculatedShippingFee();
    return Math.max(0, itemsTotal - voucherDiscount + shipping + (this.isBuyNowMode() ? 0 : (this.cartService.pricing().giftWrapFee || 0)));
  });

  // Calculate required deposit amount based on BP-03 rules
  calculatedDepositAmount = computed(() => {
    if (this.pendingOrder()) {
      return this.pendingOrder().pricing.depositAmount;
    }
    const total = this.calculatedTotalAmount();
    if (this.directGift() || this.selectedPaymentMethod() !== 'COD') return total;
    const items = this.displayItems();
    const customDeposit = items.reduce((sum: number, item: any) => {
      const isCustom = this.isBuyNowMode()
        ? this.hasCustomItems()
        : !!item.isCustom;
      return sum + (isCustom ? Math.round((item.price ?? item.unitPrice ?? 0) * item.quantity * 0.5) : 0);
    }, 0);
    return Math.min(total, customDeposit);
  });

  setDirectGift(enabled: boolean) {
    if (this.pendingOrder() || this.isSubmitting() || enabled === this.directGift()) return;
    this.giftError.set('');
    if (enabled) {
      this.selfDelivery = { customerName: this.customerName, customerPhone: this.customerPhone, customerEmail: this.customerEmail, street: this.street, provinceCode: this.provinceCode, wardCode: this.wardCode, legacyAddress: this.legacyAddress, selectedRecipientId: this.selectedRecipientId, payment: this.selectedPaymentMethod() };
      this.buyerName = this.customerName; this.buyerPhone = this.customerPhone; this.buyerEmail = this.customerEmail;
      this.customerName = ''; this.customerPhone = ''; this.street = ''; this.legacyAddress = ''; this.selectedRecipientId = '';
      this.changeProvince('');
      this.selectedPaymentMethod.set('VIETQR');
    } else if (this.selfDelivery) {
      const previous = this.selfDelivery;
      this.customerName = this.buyerName; this.customerPhone = this.buyerPhone; this.customerEmail = this.buyerEmail;
      this.street = previous.street; this.legacyAddress = previous.legacyAddress; this.selectedRecipientId = previous.selectedRecipientId;
      this.changeProvince(previous.provinceCode, previous.wardCode);
      this.selectedPaymentMethod.set(previous.payment); this.districtName = '';
    }
    this.directGift.set(enabled);
    this.showRecipientValidation.set(false); this.recipientFormError.set(null);
  }
  private giftFormValid() {
    const phone = (value: string) => value.replace(/[\s().-]/g, '').replace(/^\+?84/, '0');
    if (this.buyerName.trim().length < 2 || !/^0[35789]\d{8}$/.test(phone(this.buyerPhone)) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.buyerEmail.trim())) {
      this.giftError.set('Nhập đầy đủ họ tên, số điện thoại và email hợp lệ của người đặt.'); return false;
    }
    if (phone(this.buyerPhone) === phone(this.customerPhone)) { this.giftError.set('Người nhận quà cần có số điện thoại khác người đặt.'); return false; }
    if (this.selectedPaymentMethod() === 'COD') { this.giftError.set('Gửi quà trực tiếp phải thanh toán trước 100%, không dùng COD.'); return false; }
    if (this.giftAnonymous && `${this.greetingCardHeading} ${this.greetingCardMessage}`.toLocaleLowerCase('vi').includes(this.buyerName.trim().toLocaleLowerCase('vi'))) { this.giftError.set('Vui lòng bỏ tên người đặt khỏi nội dung thiệp ẩn danh.'); return false; }
    return true;
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.isBuyNowQuery.set(params['buyNow'] === '1');
    });

    const user = this.authService.currentUser();
    if (user) {
      this.customerName = user.fullName || user.name || '';
      this.customerPhone = user.phone || '';
      this.customerEmail = user.email || '';
      if (user.address?.detailAddress || user.address?.street) {
        this.street = user.address.detailAddress || user.address.street || '';
        this.legacyAddress = [this.street, user.address.ward, user.address.district, user.address.city].filter(Boolean).join(', ');
      }
    }
    this.loadProvinces();
    this.loadGreetingCardTemplates();
    if (this.authService.isAuthenticated()) this.loadRecipients();
  }

  loadRecipients(): void {
    if (!this.authService.isAuthenticated()) return;
    this.recipientsLoading.set(true);
    this.recipientError.set(null);
    this.pageSubscriptions.add(this.recipientService.list().subscribe({
      next: list => { this.recipients.set(list); this.recipientsLoading.set(false); },
      error: () => { this.recipientsLoading.set(false); this.recipientError.set('Không tải được danh bạ. Bạn vẫn có thể nhập người nhận mới.'); },
    }));
  }

  loadGreetingCardTemplates(): void {
    if (this.greetingCardTemplatesLoading()) return;
    this.greetingCardTemplatesLoading.set(true);
    this.greetingCardTemplatesError.set(false);
    this.pageSubscriptions.add(this.orderService.getGreetingCardTemplates().subscribe({
      next: templates => { this.greetingCardTemplates.set(templates); this.greetingCardTemplatesLoading.set(false); },
      error: () => { this.greetingCardTemplatesError.set(true); this.greetingCardTemplatesLoading.set(false); },
    }));
  }

  private loadProvinces(): void {
    this.provincesLoading.set(true);
    this.locationError.set(null);
    this.pageSubscriptions.add(this.recipientService.provinces().subscribe({
      next: list => { this.provinces.set(list); this.provincesLoading.set(false); },
      error: () => { this.provincesLoading.set(false); this.locationError.set('Không tải được tỉnh/thành phố. Vui lòng thử lại.'); },
    }));
  }

  changeProvince(code: string, selectedWard = ''): void {
    this.wardsSubscription?.unsubscribe();
    this.provinceCode = code;
    this.wardCode = '';
    this.wards.set([]);
    this.wardsLoading.set(false);
    this.locationError.set(null);
    this.recipientNotice.set(null);
    if (!code) return;
    this.wardsLoading.set(true);
    this.wardsSubscription = this.recipientService.wards(code).subscribe({
      next: list => {
        this.wards.set(list);
        this.wardCode = list.some(item => item.code === selectedWard) ? selectedWard : '';
        this.wardsLoading.set(false);
      },
      error: () => { this.wardsLoading.set(false); this.locationError.set('Không tải được phường/xã. Vui lòng thử lại.'); },
    });
  }

  retryLocations(): void {
    if (!this.provinces().length) this.loadProvinces();
    if (this.provinceCode) this.changeProvince(this.provinceCode, this.recipients().find(item => item.id === this.selectedRecipientId)?.wardCode);
  }

  selectRecipient(id: string): void {
    this.selectedRecipientId = id;
    this.recipientNotice.set(null);
    this.recipientFormError.set(null);
    const recipient = this.recipients().find(item => item.id === id);
    this.customerName = recipient?.name || '';
    this.customerPhone = recipient?.phone || '';
    this.street = recipient?.street || '';
    this.legacyAddress = '';
    this.changeProvince(recipient?.provinceCode || '', recipient?.wardCode || '');
  }

  recipientValid(): boolean {
    return this.recipientNameValid() && this.recipientPhoneValid() && (this.usesSavedBuyerAddress() || (this.streetValid() && !!this.provinceCode && !!this.wardCode && !!this.customerAddress && !this.wardsLoading()));
  }

  recipientNameValid(): boolean { return this.customerName.trim().length >= 2 && this.customerName.trim().length <= 100; }
  recipientPhoneValid(): boolean { const phone = this.customerPhone.replace(/[\s().-]/g, '').replace(/^\+?84/, '0'); return /^0\d{9}$/.test(phone); }
  streetValid(): boolean { return this.street.trim().length >= 3 && this.street.trim().length <= 200; }

  saveRecipient(): void {
    if (!this.authService.isAuthenticated() || !this.recipientValid() || this.recipientSaving() || this.recipientsLoading() || this.pendingOrder()) return;
    this.recipientSaving.set(true);
    this.recipientNotice.set(null);
    this.recipientFormError.set(null);
    const input = {
      purpose: this.directGift() ? 'RECIPIENT' as const : 'DELIVERY' as const,
      name: this.customerName.trim().replace(/\s+/g, ' '),
      phone: this.customerPhone.replace(/[\s().-]/g, '').replace(/^\+?84/, '0'),
      provinceCode: this.provinceCode, wardCode: this.wardCode, street: this.street.trim().replace(/\s+/g, ' '),
    };
    this.pageSubscriptions.add(this.recipientService.save(input).subscribe({
      next: list => {
        this.recipients.set(list);
        this.selectedRecipientId = list.find(item => (item.purpose || 'RECIPIENT') === input.purpose && item.phone === input.phone && item.name.toLocaleLowerCase('vi') === input.name.toLocaleLowerCase('vi') && item.provinceCode === input.provinceCode && item.wardCode === input.wardCode && item.street.toLocaleLowerCase('vi') === input.street.toLocaleLowerCase('vi'))?.id || '';
        this.recipientSaving.set(false);
        if (!this.directGift() && this.buyerAddressChoice() === 'new' && this.selectedRecipientId) this.buyerAddressChoice.set(this.selectedRecipientId);
        this.recipientNotice.set(this.directGift() ? 'Đã lưu vào danh bạ người nhận trong hồ sơ.' : 'Đã lưu địa chỉ giao hàng vào hồ sơ.');
      },
      error: err => { this.recipientSaving.set(false); this.recipientFormError.set(typeof err.error?.message === 'string' ? err.error.message : 'Không lưu được người nhận. Vui lòng thử lại.'); },
    }));
  }

  removeRecipient(): void {
    if (!this.authService.isAuthenticated() || !this.selectedRecipientId || this.pendingOrder() || this.recipientSaving()) return;
    this.recipientSaving.set(true);
    this.recipientFormError.set(null);
    this.pageSubscriptions.add(this.recipientService.remove(this.selectedRecipientId).subscribe({
      next: list => { this.recipients.set(list); this.selectedRecipientId = ''; this.recipientSaving.set(false); this.recipientNotice.set('Đã xóa khỏi danh bạ. Thông tin đang nhập vẫn được giữ để đặt hàng.'); },
      error: () => { this.recipientSaving.set(false); this.recipientFormError.set('Không xóa được người nhận. Vui lòng thử lại.'); },
    }));
  }

  submitOrder(): void {
    if (!this.isBuyNowMode() && (this.cartService.cart()?.packaging?.valid === false || this.cartService.packagingSyncPending?.())) {
      this.orderError.set('Vui lòng quay lại giỏ hàng để cập nhật cách đóng gói.'); return;
    }
    if (this.isSubmitting() || this.pendingOrder() || this.shippingSyncPending() || this.cartService.quantitySyncPending() || this.cartService.voucherSyncPending()) return;
    this.greetingCardError.set(null);
    if (this.directGift() && !this.giftFormValid()) return;
    if (this.includeGreetingCard()) {
      const heading = this.greetingCardHeading.trim();
      if (!heading || heading.length > 80) {
        this.greetingCardError.set('Vui lòng nhập tiêu đề thiệp từ 1 đến 80 ký tự.');
        return;
      }
      const message = this.greetingCardMessage.trim().replace(/\r\n?/g, '\n');
      if (!this.selectedGreetingCardTemplate() || !message || message.length > (this.directGift() ? 200 : 300) || message.split('\n').length > 6) {
        this.greetingCardError.set(`Vui lòng chọn mẫu thiệp và nhập lời chúc từ 1 đến ${this.directGift() ? 200 : 300} ký tự, tối đa 6 dòng.`);
        return;
      }
    }
    if (this.isBuyNowMode()) {
      if (!this.cartService.buyNowItem()) {
        alert('Thông tin đơn hàng Mua Ngay không hợp lệ hoặc đã hết hạn.');
        return;
      }
    } else {
      if (this.cartService.itemsCount() === 0) {
        alert('Giỏ hàng không hợp lệ hoặc đang trống!');
        return;
      }
    }

    if (!this.recipientValid()) {
      this.showRecipientValidation.set(true);
      this.recipientFormError.set('Vui lòng nhập tên người nhận, số điện thoại hợp lệ gồm 10 số, chọn tỉnh/thành và phường/xã, rồi nhập số nhà, tên đường.');
      return;
    }
    this.showRecipientValidation.set(false);
    this.recipientFormError.set(null);

    if (!this.authService.isAuthenticated() && this.selectedPaymentMethod() === 'COD' && !this.guestOtpVerified()) {
      this.requestGuestCodOtp();
      return;
    }

    this.orderError.set('');
    this.isSubmitting.set(true);
    this.paymentError.set(null);

    const orderPayload: any = {
      ...(this.directGift() ? { gift: { enabled: true, anonymous: this.giftAnonymous, sender: { name: this.buyerName.trim(), phone: this.buyerPhone.trim(), email: this.buyerEmail.trim() } } } : {}),
      ...(this.includeGreetingCard() ? { greetingCard: { templateId: this.greetingCardTemplateId(), heading: this.greetingCardHeading.trim().replace(/\s+/g, ' '), message: this.greetingCardMessage.trim(), senderName: this.cardSenderName, recipientName: this.cardRecipientName } } : {}),
      customerInfo: {
        name: this.customerName.trim(),
        phone: this.customerPhone.replace(/[\s().-]/g, '').replace(/^\+?84/, '0'),
        email: this.directGift() ? '' : this.customerEmail.trim(),
        ...(this.directGift() ? { districtName: this.districtName.trim() } : {}),
        address: this.customerAddress.trim(),
        ...(!this.usesSavedBuyerAddress() ? { provinceCode: this.provinceCode, wardCode: this.wardCode, street: this.street.trim() } : {}),
        note: this.customerNote.trim()
      },
      paymentMode: this.calculatedDepositAmount() < this.calculatedTotalAmount() ? 'DEPOSIT_50' : 'FULL_PAYMENT',
      paymentMethod: this.selectedPaymentMethod(),
      shippingMethod: this.selectedShippingMethod(),
      sessionId: this.cartService.getSessionId(),
      ...(!this.authService.isAuthenticated() && this.selectedPaymentMethod() === 'COD'
        ? { guestCodOtpChallengeId: this.guestOtpChallengeId() } : {})
    };

    if (this.isBuyNowMode()) {
      const bn = this.cartService.buyNowItem();
      orderPayload.buyNowItem = {
        productId: typeof bn.productId === 'object' ? bn.productId._id : bn.productId,
        variantName: bn.variantName,
        variantSku: bn.variantSku,
        quantity: bn.quantity,
        customDetails: bn.customDetails
      };
    }

    this.orderService.createOrder(orderPayload).subscribe({
      next: (order: any) => {
        this.isSubmitting.set(false);
        this.guestOtpCountdown?.unsubscribe();
        this.guestOtpVerified.set(false);
        this.guestOtpChallengeId.set('');
        this.guestOtpCode = '';
        if (this.isBuyNowMode()) {
          this.cartService.clearBuyNowItem(); // Clear buy-now item, keep regular cart safe!
        } else {
          this.cartService.loadCart(); // Refresh cart to empty state
        }

        // Standard product + COD => No QR payment modal needed, go directly to completion page (AF3)
        if (order.pricing.depositAmount === 0) {
          this.router.navigate(['/orders', order.orderCode], { state: { lookupPhone: (order.gift?.enabled ? order.gift.sender.phone : order.customerInfo?.phone) } });
        } else {
          // Requires Online Payment / QR Deposit => Display VietQR Payment Modal (AF2, AF4)
          this.pendingOrder.set(order);
          this.showPaymentModal.set(true);
          this.requestPaymentConfirmation();
        }
      },
      error: (err) => {
        this.isSubmitting.set(false);
        const message = err.error?.message || 'Có lỗi xảy ra khi khởi tạo đơn hàng';
        this.orderError.set(message);
        if (!this.authService.isAuthenticated() && this.selectedPaymentMethod() === 'COD' && /otp|xác minh/i.test(message)) {
          this.guestOtpVerified.set(false);
          this.guestOtpChallengeId.set('');
        }
        if (!this.isBuyNowMode()) this.cartService.loadCart();
      }
    });
  }

  normalizedCustomerPhone(): string {
    return this.customerPhone.replace(/[\s().-]/g, '').replace(/^\+?84/, '0');
  }

  guestOtpCodeValid(): boolean { return /^\d{6}$/.test(this.guestOtpCode); }

  private startGuestOtpCountdown(seconds: number): void {
    this.guestOtpCountdown?.unsubscribe();
    this.guestOtpSeconds.set(Math.max(0, seconds));
    this.guestOtpCountdown = timer(1000, 1000).subscribe(() => {
      const remaining = this.guestOtpSeconds();
      if (remaining <= 1) {
        this.guestOtpSeconds.set(0);
        this.guestOtpCountdown?.unsubscribe();
      } else this.guestOtpSeconds.set(remaining - 1);
    });
  }

  private requestGuestCodOtp(): void {
    if (this.guestOtpBusy()) return;
    this.guestOtpBusy.set(true);
    this.guestOtpError.set('');
    this.orderError.set('');
    this.isSubmitting.set(true);
    this.orderService.sendGuestCodOtp(this.normalizedCustomerPhone(), this.cartService.getSessionId()).subscribe({
      next: response => {
        this.isSubmitting.set(false);
        this.guestOtpBusy.set(false);
        this.guestOtpChallengeId.set(response.challengeId);
        this.guestOtpDemoCode.set(response.demoCode || '');
        this.guestOtpAttemptsRemaining.set(response.attemptsRemaining ?? 5);
        this.guestOtpResendsRemaining.set(response.resendsRemaining ?? 4);
        this.guestOtpCode = '';
        this.guestOtpDemoCode.set(response.demoCode || '');
        if (response.verified) {
          this.guestOtpVerified.set(true);
          this.submitOrder();
        } else this.guestOtpModalSet(true, response.expiresInSeconds ?? 60);
      },
      error: error => {
        this.isSubmitting.set(false);
        this.guestOtpBusy.set(false);
        this.orderError.set(error.error?.message || 'Không gửi được OTP. Đơn hàng chưa được tạo.');
      }
    });
  }

  private guestOtpModalSet(open: boolean, seconds = 60): void {
    this.showGuestOtpModal.set(open);
    if (open) this.startGuestOtpCountdown(seconds);
    else this.guestOtpCountdown?.unsubscribe();
  }

  verifyGuestCodOtp(): void {
    if (this.guestOtpBusy() || !this.guestOtpChallengeId() || !this.guestOtpCodeValid() || this.guestOtpSeconds() === 0) return;
    this.guestOtpBusy.set(true);
    this.guestOtpError.set('');
    this.orderService.verifyGuestCodOtp(
      this.guestOtpChallengeId(), this.normalizedCustomerPhone(), this.cartService.getSessionId(), this.guestOtpCode,
    ).subscribe({
      next: response => {
        this.guestOtpBusy.set(false);
        this.guestOtpAttemptsRemaining.set(response.attemptsRemaining ?? 0);
        if (response.verified) {
          this.guestOtpVerified.set(true);
          this.guestOtpCode = '';
          this.guestOtpModalSet(false);
          this.submitOrder();
        } else {
          this.guestOtpCode = '';
          this.guestOtpError.set(response.message || 'Mã OTP chưa hợp lệ.');
          if (response.attemptsRemaining <= 0) this.cancelGuestCodOtp();
        }
      },
      error: error => {
        this.guestOtpBusy.set(false);
        this.guestOtpError.set(error.error?.message || 'Không xác minh được OTP. Vui lòng thử lại.');
      }
    });
  }

  resendGuestCodOtp(): void {
    if (this.guestOtpBusy() || this.guestOtpAttemptsRemaining() <= 0 || this.guestOtpResendsRemaining() <= 0) return;
    this.guestOtpBusy.set(true);
    this.guestOtpError.set('');
    this.orderService.resendGuestCodOtp(this.guestOtpChallengeId(), this.normalizedCustomerPhone(), this.cartService.getSessionId()).subscribe({
      next: response => {
        this.guestOtpBusy.set(false);
        this.guestOtpAttemptsRemaining.set(response.attemptsRemaining ?? this.guestOtpAttemptsRemaining());
        this.guestOtpResendsRemaining.set(response.resendsRemaining ?? Math.max(0, this.guestOtpResendsRemaining() - 1));
        this.guestOtpCode = '';
        this.guestOtpDemoCode.set(response.demoCode || '');
        this.startGuestOtpCountdown(response.expiresInSeconds ?? 60);
      },
      error: error => {
        this.guestOtpBusy.set(false);
        this.guestOtpError.set(error.error?.message || 'Không gửi lại được OTP.');
      }
    });
  }

  cancelGuestCodOtp(): void {
    this.guestOtpModalSet(false);
    this.guestOtpCode = '';
    this.guestOtpError.set('');
    this.guestOtpVerified.set(false);
    this.guestOtpChallengeId.set('');
    this.guestOtpDemoCode.set('');
  }

  ngOnDestroy(): void {
    this.paymentPolling?.unsubscribe();
    this.guestOtpCountdown?.unsubscribe();
    this.pageSubscriptions.unsubscribe();
    this.wardsSubscription?.unsubscribe();
  }

  retryPayment(): void {
    this.paymentError.set(null);
    this.qrImageFailed.set(false);
    this.qrVersion.update(value => value + 1);
    this.requestPaymentConfirmation();
  }

  paymentOtpCodeValid(): boolean { return /^\d{6}$/.test(this.paymentOtpCode); }

  private paymentPhone(order: any): string | undefined {
    return order.gift?.enabled ? order.gift.sender.phone : order.customerInfo?.phone;
  }

  private showPaymentResult(order: any): void {
    this.showPaymentModal.set(false);
    this.router.navigate(['/payment-result', order.orderCode], { state: { lookupPhone: this.paymentPhone(order) } });
  }

  private requestPaymentConfirmation(): void {
    const order = this.pendingOrder();
    if (!order) return;
    if (this.demoPayment() === false) { this.startPaymentPolling(); return; }
    this.paymentPolling?.unsubscribe();
    this.paymentOtpDemoCode.set('');
    this.paymentOtpCode = '';
    // Allow time for a sleeping demo host to wake up.
    this.paymentPolling = this.orderService.requestDemoPaymentOtp(order.orderCode, this.paymentPhone(order)).pipe(timeout(60000)).subscribe({
      next: response => {
        this.demoPayment.set(response.enabled);
        if (!response.enabled) this.startPaymentPolling();
        else if (response.paid) this.showPaymentResult(order);
        else this.paymentOtpDemoCode.set(response.demoCode || '');
      },
      error: error => this.paymentError.set(error.error?.message || 'Không lấy được mã OTP. Vui lòng kiểm tra kết nối và thử lại.'),
    });
  }

  confirmDemoPayment(): void {
    const order = this.pendingOrder();
    if (!order || this.paymentOtpBusy() || !this.paymentOtpCodeValid()) return;
    this.paymentOtpBusy.set(true);
    this.paymentError.set(null);
    this.paymentPolling?.unsubscribe();
    this.paymentPolling = this.orderService.confirmDemoPayment(order.orderCode, this.paymentOtpCode, this.paymentPhone(order)).pipe(timeout(60000)).subscribe({
      next: latest => {
        this.paymentOtpBusy.set(false);
        this.showPaymentResult(latest);
      },
      error: error => {
        this.paymentOtpBusy.set(false);
        this.paymentError.set(error.error?.message || 'Không xác nhận được thanh toán. Vui lòng kiểm tra kết nối và thử lại.');
      },
    });
  }

  private startPaymentPolling(): void {
    this.paymentPolling?.unsubscribe();
    const order = this.pendingOrder();
    if (!order) return;
    this.paymentWaitStarted = Date.now();
    this.paymentPolling = timer(0, 5000).pipe(
      exhaustMap(() => this.orderService.getOrderByCode(order.orderCode, (order.gift?.enabled ? order.gift.sender.phone : order.customerInfo?.phone)).pipe(
        timeout(10000),
        catchError(() => of(null))
      ))
    ).subscribe(latest => {
      if (latest) {
        this.pendingOrder.set(latest);
        const paid = latest.paymentStatus === 'PAID_FULL' ||
          (latest.paymentStatus === 'PARTIALLY_PAID_DEPOSIT_50' && latest.pricing && latest.pricing.depositAmount < latest.pricing.totalAmount);
        if (paid) {
          this.paymentPolling?.unsubscribe();
          this.showPaymentModal.set(false);
          this.router.navigate(['/payment-result', latest.orderCode], {
            state: { lookupPhone: (order.gift?.enabled ? order.gift.sender.phone : order.customerInfo?.phone) }
          });
          return;
        }
        if (['CANCELLED', 'RETURNED_BP06', 'DELIVERED'].includes(latest.orderStatus) || latest.paymentStatus === 'REFUNDED') {
          this.paymentPolling?.unsubscribe();
          this.showPaymentModal.set(false);
          this.router.navigate(['/orders', latest.orderCode], { state: { lookupPhone: (order.gift?.enabled ? order.gift.sender.phone : order.customerInfo?.phone) } });
          return;
        }
      }
      if (!latest) {
        this.paymentError.set('Chưa kết nối được với hệ thống xác nhận. Hệ thống sẽ tự kiểm tra lại; nếu đã chuyển tiền, vui lòng không thanh toán thêm.');
      } else if (Date.now() - this.paymentWaitStarted >= 5 * 60 * 1000) {
        this.paymentError.set('Chưa nhận được xác nhận thanh toán từ hệ thống. Nếu chưa chuyển tiền, bạn có thể thử lại bằng mã QR của đơn hàng này.');
      } else if (!this.qrImageFailed()) {
        this.paymentError.set(null);
      }
    });
  }

  onQrImageError(event: Event): void {
    // Never substitute a decorative QR that cannot initiate the bank transfer.
    (event.target as HTMLImageElement).hidden = true;
    this.qrImageFailed.set(true);
    if (!this.demoPayment()) this.paymentError.set('Không tải được mã QR thanh toán. Vui lòng thử lại hoặc sử dụng thông tin chuyển khoản bên dưới.');
  }
}
