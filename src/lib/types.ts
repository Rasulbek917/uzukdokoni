import type { ProductKind } from './product-kind';
import type { DeliveryMethodId, PaymentMethodId } from './order';

export interface MetalDot {
  code: string;
  name: string;
  hex: string;
  hexAccent: string | null;
  image: string | null;
  imageAlt: string | null;
}

export interface ProductCard {
  id: string;
  slug: string;
  sku: string;
  name: string;
  price: number;
  oldPrice: number | null;
  discountPct: number;
  image: string | null;
  imageAlt: string | null;
  metals: MetalDot[];
  purities: number[];
  /** Eng arzon variant vazni, gramm */
  weight: number;
  isNew: boolean;
  isBestseller: boolean;
  inStock: boolean;
  has360: boolean;
  isSet: boolean;
}

export interface Variant {
  id: string;
  sku: string;
  metal: string;
  purity: number;
  size: number | null;
  weight: number;
  price: number;
  oldPrice: number | null;
  stock: number;
}

export interface ProductReview {
  id: string;
  author: string;
  rating: number;
  text: string;
  date: string;
}

export interface ProductDetail extends ProductCard {
  kind: ProductKind;
  description: string;
  care: string;
  gender: 'WOMEN' | 'MEN' | 'UNISEX' | 'COUPLE';
  stone: { code: string; name: string; hex: string; shape: string | null; milliCt: number | null } | null;
  bandWidth: number | null;
  collection: { slug: string; name: string } | null;
  category: { slug: string; name: string } | null;
  variants: Variant[];
  images: { url: string; alt: string; metal: string | null }[];
  videos: { url: string; poster: string | null }[];
  frames: string[];
  model: string | null;
  rating: number;
  reviewCount: number;
  reviews: ProductReview[];
  seoTitle: string;
  seoDescription: string;
}

export interface CartLine {
  key: string;
  kind: 'product' | 'custom';
  variantId: string | null;
  designCode: string | null;
  slug: string | null;
  name: string;
  details: string;
  sku: string;
  image: string | null;
  price: number;
  oldPrice: number | null;
  quantity: number;
  stock: number;
  /** So'ralgan miqdor zaxiradan ko'p bo'lgani uchun kamaytirildi */
  adjusted: boolean;
}

export interface CartQuote {
  lines: CartLine[];
  /** Sotuvdan olingan yoki tugagan mahsulotlar soni */
  removed: number;
  subtotal: number;
  discount: number;
  coupon: { code: string; valid: boolean; reason: string | null; minSubtotal: number } | null;
  delivery: Record<DeliveryMethodId, number>;
}

export interface PaymentOption {
  id: PaymentMethodId;
  mode: 'live' | 'sandbox' | 'offline';
}
