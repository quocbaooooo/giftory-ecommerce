import { PillSearchComponent } from './shared/components/pill-search/pill-search.component';
import { ShoppingOverlaysComponent } from './shared/components/shopping-overlays.component';
import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs/operators';
import { SidebarRailComponent } from './shared/components/sidebar-rail/sidebar-rail.component';
import { AiConciergeComponent } from './shared/components/ai-concierge/ai-concierge.component';
import { AuthService } from './core/services/auth.service';
import { CartService } from './core/services/cart.service';

export interface AnnouncementItem {
  icon: string;
  badge: string;
  text: string;
  linkText: string;
  link: string;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    ShoppingOverlaysComponent,
    PillSearchComponent,
    RouterModule,
    SidebarRailComponent,
    AiConciergeComponent
  ],
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent {
  private router = inject(Router);
  authService = inject(AuthService);
  cartService = inject(CartService);

  isHomeRoute = signal(true);
  isBlogRoute = signal(false);
  isPurchaseRoute = signal(false);
  isCheckoutRoute = signal(false);
  isAuthRoute = signal(false);
  isAdminRoute = signal<boolean>(false);
  isCustomStudioRoute = signal<boolean>(false);
  mobileMenuOpen = signal<boolean>(false);

  // Auto-rotating Announcement Ticker (3-4 seconds per message)
  announcements: AnnouncementItem[] = [
    {
      icon: 'stars',
      badge: 'Bespoke Studio',
      text: 'Hệ sinh thái Quà Tặng Bespoke Giftory • Thiết kế 1:1 độc bản',
      linkText: 'Khám phá Studio',
      link: '/custom-studio'
    },
    {
      icon: 'local_shipping',
      badge: 'Freeship 250K',
      text: 'Miễn phí giao hàng tiêu chuẩn cho đơn từ 250.000đ',
      linkText: 'Mua sắm ngay',
      link: '/products'
    },
    {
      icon: 'edit_note',
      badge: 'Thiệp Độc Bản',
      text: 'Chọn mẫu thiệp và gửi lời chúc để xưởng in kèm trong gói quà',
      linkText: 'Xem chi tiết',
      link: '/shopping-guide'
    },
    {
      icon: 'card_membership',
      badge: 'Giftory Rewards',
      text: 'Đăng ký hội viên Giftory Club & Nhận ngay 100 điểm thưởng',
      linkText: 'Nhận 100 điểm',
      link: '/loyalty'
    },
    {
      icon: 'auto_stories',
      badge: 'Blog Giftory',
      text: 'Câu chuyện và gợi ý chọn quà',
      linkText: 'Đọc Blog',
      link: '/blog'
    }
  ];

  currentAnnouncementIndex = signal<number>(0);

  constructor() {
    queueMicrotask(() => this.authService.refreshProfile());
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      this.isHomeRoute.set(path === "/");
      this.isBlogRoute.set(/^\/blog(?:\/|$)/.test(path));
      this.isPurchaseRoute.set(/^\/(cart|checkout)(?:[/?#]|$)/.test(path));
      this.isCheckoutRoute.set(/^\/checkout(?:[/?#]|$)/.test(path));
      this.isAuthRoute.set(/^\/(login|register|forgot-password|reset-password)(?:[/?#]|$)/.test(path));
      this.isAdminRoute.set(path.startsWith('/admin'));
      this.isCustomStudioRoute.set(path.startsWith('/custom-studio'));

      // Ticker interval every 3.5s
      setInterval(() => {
        this.currentAnnouncementIndex.update(idx => (idx + 1) % this.announcements.length);
      }, 3500);
    }

    this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe((event: any) => {
      this.isAuthRoute.set(/^\/(login|register|forgot-password|reset-password)(?:[/?#]|$)/.test(event.urlAfterRedirects));
      this.isAdminRoute.set(event.urlAfterRedirects.startsWith('/admin'));
      this.isCustomStudioRoute.set(event.urlAfterRedirects.startsWith('/custom-studio'));
      this.isHomeRoute.set(event.urlAfterRedirects.split(/[?#]/)[0] === "/");
      this.isBlogRoute.set(/^\/blog(?:\/|$)/.test(event.urlAfterRedirects.split(/[?#]/)[0]));
      this.isPurchaseRoute.set(/^\/(cart|checkout)(?:[/?#]|$)/.test(event.urlAfterRedirects));
      this.isCheckoutRoute.set(/^\/checkout(?:[/?#]|$)/.test(event.urlAfterRedirects));
      window.scrollTo(0, 0);
    });
  }

  nextAnnouncement() {
    this.currentAnnouncementIndex.update(idx => (idx + 1) % this.announcements.length);
  }

  prevAnnouncement() {
    this.currentAnnouncementIndex.update(idx => (idx - 1 + this.announcements.length) % this.announcements.length);
  }

  toggleMobileMenu() {
    this.mobileMenuOpen.update(v => !v);
  }
}
