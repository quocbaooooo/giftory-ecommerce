import { Routes } from '@angular/router';
import { christmasStory, giftStory } from './features/blog/blog-posts';
import { authGuard, adminGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: 'reviews', canActivate: [authGuard], loadComponent: () => import('./features/reviews/reviews.component').then(m => m.ReviewsComponent) },
  { path: 'care', canActivate: [authGuard], loadComponent: () => import('./features/care/care.component').then(m => m.CareComponent) },
  // Customer Storefront Routes
  {
    path: '',
    loadComponent: () => import('./features/home/home.component').then(m => m.HomeComponent)
  },
  {
    path: 'products',
    loadComponent: () => import('./features/products/products.component').then(m => m.ProductsComponent)
  },
  {
    path: 'blog',
    pathMatch: 'full',
    title: 'Blog Giftory',
    loadComponent: () => import('./features/blog/blog-index.component').then(m => m.BlogIndexComponent)
  },
  {
    path: 'blog/' + giftStory.slug,
    title: giftStory.title + ' | Giftory',
    loadComponent: () => import('./features/blog/blog.component').then(m => m.BlogComponent)
  },
  {
    path: 'blog/' + christmasStory.slug,
    title: christmasStory.title + ' | Giftory',
    data: { christmas: true },
    loadComponent: () => import('./features/blog/blog.component').then(m => m.BlogComponent)
  },
  {
    path: 'products/:slug',
    loadComponent: () => import('./features/products/product-detail/product-detail.component').then(m => m.ProductDetailComponent)
  },
  {
    path: 'custom-studio',
    loadComponent: () => import('./features/custom-studio/custom-studio.component').then(m => m.CustomStudioComponent)
  },
  {
    path: 'custom-studio/:id',
    loadComponent: () => import('./features/custom-studio/custom-studio.component').then(m => m.CustomStudioComponent)
  },
  {
    path: 'flash-sale',
    loadComponent: () => import('./features/flash-sale/flash-sale.component').then(m => m.FlashSaleComponent)
  },
  {
    path: 'cart',
    loadComponent: () => import('./features/cart/cart.component').then(m => m.CartComponent)
  },
  {
    path: 'checkout',
    loadComponent: () => import('./features/checkout/checkout.component').then(m => m.CheckoutComponent)
  },
  {
    path: 'payment-result/:code',
    loadComponent: () => import('./features/checkout/payment-result.component').then(m => m.PaymentResultComponent)
  },
  {
    path: 'orders',
    loadComponent: () => import('./features/orders/orders.component').then(m => m.OrdersComponent)
  },
  { path: 'gift/:code', loadComponent: () => import('./features/orders/gift-recipient.component').then(m => m.GiftRecipientComponent) },
  { path: 'admin/orders/:code/gift-slip', canActivate: [adminGuard], loadComponent: () => import('./features/admin/orders/gift-slip-print.component').then(m => m.GiftSlipPrintComponent) },
  {
    path: 'orders/:code',
    loadComponent: () => import('./features/orders/orders.component').then(m => m.OrdersComponent)
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () => import('./features/profile/profile.component').then(m => m.ProfileComponent)
  },
  {
    path: 'loyalty',
    loadComponent: () => import('./features/loyalty/loyalty.component').then(m => m.LoyaltyComponent)
  },
  {
    path: 'wishlist',
    loadComponent: () => import('./features/wishlist/wishlist.component').then(m => m.WishlistComponent)
  },
  {
    path: 'saved-designs',
    loadComponent: () => import('./features/wishlist/wishlist.component').then(m => m.WishlistComponent)
  },
  {
    path: 'shopping-guide',
    loadComponent: () => import('./features/shopping-guide/shopping-guide.component').then(m => m.ShoppingGuideComponent)
  },
  {
    path: 'login',
    data: { authMode: 'login' },
    loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'register',
    data: { authMode: 'register' },
    loadComponent: () => import('./features/auth/register.component').then(m => m.RegisterComponent)
  },

  { path: 'forgot-password', data: { authMode: 'forgot' }, loadComponent: () => import('./features/auth/auth-page.component').then(m => m.AuthPageComponent) },
  { path: 'reset-password', data: { authMode: 'reset' }, loadComponent: () => import('./features/auth/auth-page.component').then(m => m.AuthPageComponent) },

  // Admin Portal Routes (Guarded by adminGuard)
  {
    path: 'admin/orders/:code/greeting-card',
    canActivate: [adminGuard],
    loadComponent: () => import('./features/admin/orders/greeting-card-print.component').then(m => m.GreetingCardPrintComponent)
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () => import('./features/admin/admin-layout.component').then(m => m.AdminLayoutComponent),
    children: [
      { path: 'care', data: { admin: true }, loadComponent: () => import('./features/care/care.component').then(m => m.CareComponent) },
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'dashboard'
      },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/admin/dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent)
      },
      {
        path: 'products',
        loadComponent: () => import('./features/admin/products/admin-products.component').then(m => m.AdminProductsComponent)
      },
      {
        path: 'categories',
        loadComponent: () => import('./features/admin/categories/admin-categories.component').then(m => m.AdminCategoriesComponent)
      },
      {
        path: 'orders',
        loadComponent: () => import('./features/admin/orders/admin-orders.component').then(m => m.AdminOrdersComponent)
      },
      {
        path: 'users',
        loadComponent: () => import('./features/admin/users/admin-users.component').then(m => m.AdminUsersComponent)
      },
      {
        path: 'marketing',
        loadComponent: () => import('./features/admin/marketing/admin-marketing.component').then(m => m.AdminMarketingComponent)
      }
    ]
  },

  // Catch-all
  {
    path: '**',
    redirectTo: ''
  }
];
