import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { Product } from '../../../core/models';
import { CartService } from '../../../core/services/cart.service';
import { WishlistService } from '../../../core/services/wishlist.service';
import { AuthService } from '../../../core/services/auth.service';
import { calculateDiscountPercent } from '../../../core/utils/product-price.util';
import { CdnImagePipe, CdnSrcsetPipe } from '../../pipes/cdn-image.pipe';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [CommonModule, RouterModule, CdnImagePipe, CdnSrcsetPipe],
  host: {
    class: 'flex flex-col h-full w-full'
  },
  styles: [`
    .wishlist-button { opacity: 0; transform: translateY(-4px) scale(.92); transition: opacity 180ms ease, transform 220ms cubic-bezier(.2,.8,.2,1), color 180ms ease; }
    .group:hover .wishlist-button, .group:focus-within .wishlist-button { opacity: 1; transform: translateY(0) scale(1); }
    @media (hover: none), (prefers-reduced-motion: reduce) {
      .wishlist-button { opacity: 1; transform: none; transition: none; }
    }
  `],
  template: `
    <article class="g-card g-card-hover w-full h-full bg-white rounded-2xl p-4 sm:p-5 shadow-shop-card border border-[#EBD3AE]/60 hover:-translate-y-1 hover:border-[#800020] transition-all duration-200 ease-out flex flex-col justify-between group relative overflow-hidden">
      <!-- Top Image with Floating Badges -->
      <div class="relative w-full aspect-square rounded-xl overflow-hidden bg-slate-50 mb-3.5 flex items-center justify-center shrink-0">
        <img 
          [attr.srcset]="(product.images ? product.images[0] : null) | cdnSrcset:320:640:960"
          sizes="(min-width: 1024px) 350px, (min-width: 640px) 45vw, 90vw"
          [src]="product.images && product.images.length ? (product.images[0] | cdnImage:640) : 'https://placehold.co/400'" 
          [alt]="product.name"
          loading="lazy" decoding="async"
          class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        >

        <!-- Top-Left Badge (Max 1 merged badge to avoid visual cluttering) -->
        <div class="absolute top-2 left-2 z-10 pointer-events-none">
          @if (product.isCustomizable && product.isFlashSale && discountPercent > 0) {
            <span class="px-2.5 py-1 rounded-full bg-[#10B981] text-white font-semibold text-[11px] shadow-sm flex items-center gap-1">
              <span class="material-symbols-outlined text-[13px]">palette</span>
              Cọc 50% • -{{ discountPercent }}%
            </span>
          } @else if (product.isCustomizable) {
            <span class="px-2.5 py-1 rounded-full bg-[#10B981] text-white font-semibold text-[11px] shadow-sm flex items-center gap-1">
              <span class="material-symbols-outlined text-[13px]">palette</span>
              Cọc 50%
            </span>
          } @else if (product.isFlashSale && discountPercent > 0) {
            <span class="px-2.5 py-1 rounded-full bg-[#F43F5E] text-white font-bold text-[11px] shadow-sm flex items-center gap-1">
              <span class="material-symbols-outlined text-[13px]">bolt</span>
              -{{ discountPercent }}%
            </span>
          }
        </div>

        <!-- Wishlist Heart Button -->
        <button 
          (click)="toggleWishlist($event)"
          class="wishlist-button absolute top-2 right-2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/80 bg-white/90 text-slate-400 shadow-md backdrop-blur-sm hover:text-[#800020] hover:shadow-lg active:scale-90 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#800020]"
          [class.text-[#F43F5E]]="isWishlisted()"
          title="Lưu vào danh sách quà tặng"
        >
          <span class="material-symbols-outlined text-[18px]" [class.fill-1]="isWishlisted()">favorite</span>
        </button>

        <!-- 3D/AR Interactive Studio Link Pill Button -->
        @if (product.isCustomizable) {
          <a 
            [routerLink]="['/custom-studio']"
            [queryParams]="{ productId: product._id }"
            (click)="$event.stopPropagation()"
            class="absolute bottom-2 left-2 right-2 py-1.5 px-2 rounded-xl bg-white/95 hover:bg-white text-[#800020] hover:text-[#660019] font-bold text-[11px] text-center shadow-md border border-[#EBD3AE] flex items-center justify-center gap-1 transition-all active:scale-95 z-10 cursor-pointer"
            title="Mở Custom Studio mô phỏng 3D"
          >
            <span class="material-symbols-outlined text-[14px]">view_in_ar</span>
            <span>Mô phỏng 3D Khắc Laser →</span>
          </a>
        }
      </div>

      <!-- Product Meta Body -->
      <div class="flex-1 flex flex-col justify-between">
        <div>
          <!-- Category & Rating Row: Fixed height 20px -->
          <div class="flex items-center justify-between text-xs text-slate-500 mb-1.5 h-5 shrink-0">
            <span class="truncate font-semibold text-slate-400 max-w-[62%]">{{ getCategoryName() }}</span>
            <div class="flex items-center gap-1 text-amber-500 font-semibold shrink-0 text-xs">
              <span class="material-symbols-outlined text-[14px]">star</span>
              <span>{{ product.rating || 4.9 }}</span>
              <span class="text-slate-400 font-normal">({{ product.soldCount || 100 }}+)</span>
            </div>
          </div>

          <!-- Title: Standardized fixed 2-line height so 1-line and 2-line titles align perfectly -->
          <div class="h-10 sm:h-11 mb-1 flex items-start">
            <a [routerLink]="['/products', product.slug]" 
               class="product-detail-link g-product-title font-bold text-sm sm:text-base text-[#2B1A1A] hover:text-[#800020] transition-colors leading-snug"
               [title]="product.name">
              <span class="line-clamp-2">{{ product.name }}</span>
            </a>
          </div>
        </div>

        <!-- Price & Action Row: Pinned to bottom, identical vertical space across all cards -->
        <div class="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div class="min-w-0 flex-1">
            <div class="flex items-baseline gap-1.5 flex-wrap">
              <span class="g-price text-base sm:text-lg font-bold text-[#800020] leading-none">
                {{ (product.salePrice && product.salePrice > 0 ? product.salePrice : product.price) | number:'1.0-0' }}đ
              </span>
              @if (product.salePrice && product.salePrice > 0 && product.salePrice < product.price) {
                <span class="text-xs text-slate-400 line-through leading-none">
                  {{ product.price | number:'1.0-0' }}đ
                </span>
              }
            </div>
            <!-- Subtitle / Deposit guarantee row: Always reserved 18px height -->
            <div class="h-4.5 min-h-[18px] flex items-center mt-1">
              @if (product.isCustomizable) {
                <span class="text-[10px] text-emerald-600 font-semibold flex items-center gap-0.5 truncate">
                  <span class="material-symbols-outlined text-[12px]">payments</span>
                  Cọc 50% chỉ từ {{ ((product.salePrice || product.price) * 0.5) | number:'1.0-0' }}đ
                </span>
              } @else {
                <span class="text-[10px] text-slate-400 font-medium flex items-center gap-0.5 truncate">
                  <span class="material-symbols-outlined text-[12px] text-emerald-500">verified</span>
                  Chính hãng • Giao nhanh
                </span>
              }
            </div>
          </div>

          <!-- Quick Action Button: Standardized height (h-9) -->
          <div class="relative z-10 shrink-0 flex items-center" [ngClass]="product.isCustomizable ? 'gap-2' : ''">
            @if (product.isCustomizable) {
              <button 
                type="button"
                (click)="quickAddToCart($event)"
                class="w-9 h-9 rounded-xl bg-[#800020] hover:bg-[#660019] text-[#FFF5E1] flex items-center justify-center transition-all duration-200 active:scale-95 shadow-md shadow-[#800020]/20 hover:shadow-lg hover:shadow-[#800020]/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#800020]"
                title="Thêm phiên bản có sẵn vào giỏ"
                aria-label="Thêm phiên bản có sẵn vào giỏ"
              >
                <span class="material-symbols-outlined text-[18px]">add_shopping_cart</span>
              </button>
              <a 
                [routerLink]="['/custom-studio']"
                [queryParams]="{ productId: product._id }"
                class="h-9 px-2.5 sm:px-3 rounded-xl bg-[#FDF0D5] hover:bg-[#EBD3AE] text-[#800020] font-semibold text-[11px] sm:text-xs flex items-center justify-center gap-1 transition-all active:scale-95 shadow-sm"
                title="Mở Studio chế tác cá nhân"
              >
                <span class="material-symbols-outlined text-[15px]">draw</span>
                <span class="hidden sm:inline">Chế tác</span>
              </a>
            } @else {
              <button 
                (click)="quickAddToCart($event)"
                class="w-9 h-9 rounded-xl bg-[#800020] hover:bg-[#660019] text-[#FFF5E1] flex items-center justify-center transition-all duration-200 active:scale-95 shadow-md shadow-[#800020]/20 hover:shadow-lg hover:shadow-[#800020]/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#800020]"
                title="Thêm nhanh vào giỏ"
              >
                <span class="material-symbols-outlined text-[18px]">add_shopping_cart</span>
              </button>
            }
          </div>
        </div>
      </div>
    </article>
  `
})
export class ProductCardComponent {
  @Input({ required: true }) product!: Product;

  get discountPercent(): number {
    return calculateDiscountPercent(this.product.price, this.product.salePrice);
  }

  cartService = inject(CartService);
  wishlistService = inject(WishlistService);
  authService = inject(AuthService);
  private router = inject(Router);

  getCategoryName(): string {
    if (!this.product.category) return 'Giftory Studio';
    let catName = '';
    if (typeof this.product.category === 'object' && this.product.category.name) {
      catName = this.product.category.name;
    } else if (typeof this.product.category === 'string') {
      catName = this.product.category;
    }

    if (!catName || catName === 'Quà Tặng Giftory') return 'Giftory Studio';

    // Avoid title redundancy (e.g. category "Móc Khóa Thỏ Gỗ Đôi" vs product title "Móc Khóa Thỏ Gỗ Đôi Cá Nhân Hóa...")
    if (this.product.name && (this.product.name.toLowerCase().startsWith(catName.toLowerCase()) || catName.length > 25)) {
      if (catName.includes('Móc Khóa')) return 'Móc Khóa & Quà Gỗ';
      if (catName.includes('Bình Giữ')) return 'Bình Giữ Nhiệt & Cốc Sứ';
      if (catName.includes('Nến Thơm')) return 'Nến Thơm & Decor';
      if (catName.includes('Sổ Tay')) return 'Sổ Tay & Bút Ký';
      if (catName.includes('Áo Thun')) return 'Thời Trang Custom';
      return 'Giftory Bespoke';
    }

    return catName;
  }

  isWishlisted(): boolean {
    return this.wishlistService.isWishlisted(this.product._id);
  }

  toggleWishlist(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.authService.isAuthenticated()) {
      alert('Vui lòng đăng nhập để lưu quà tặng yêu thích!');
      return;
    }
    this.wishlistService.toggleProduct(this.product._id).subscribe();
  }

  quickAddToCart(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.cartService.openQuick(this.product);
  }
}
