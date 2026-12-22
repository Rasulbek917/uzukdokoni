import type { DeliveryMethodId, OrderStatusId, PaymentMethodId } from './order';

export const STATUS: Record<OrderStatusId, string> = { NEW: 'Yangi', CONFIRMED: 'Tasdiqlangan', PREPARING: 'Tayyorlanmoqda', READY: 'Tayyor', SHIPPING: 'Yetkazilmoqda', DELIVERED: 'Yetkazilgan', CANCELLED: 'Bekor qilingan' };
export const PRODUCTION = { REVIEW: 'Tekshirilmoqda', DESIGN: 'Dizayn tasdiqlanmoqda', CASTING: 'Quyilmoqda', SETTING: 'Tosh o‘rnatilmoqda', POLISHING: 'Sayqallanmoqda', DONE: 'Tayyor' } as const;
export const PAYMENT: Record<PaymentMethodId, string> = { CASH: 'Naqd', CLICK: 'Click', PAYME: 'Payme', UZUM: 'Uzum', CARD: 'Bank kartasi' };
export const PAY_STATUS = { PENDING: 'To‘lanmagan', PAID: 'To‘langan', CANCELLED: 'To‘lov bekor', REFUNDED: 'Qaytarilgan' } as const;
export const DELIVERY: Record<DeliveryMethodId, string> = { PICKUP: 'Do‘kondan olib ketish', COURIER: 'Kuryer', REGIONAL: 'Viloyatga yetkazish' };
export const ROLE = { SUPER_ADMIN: 'Bosh admin', ADMIN: 'Admin', MANAGER: 'Menejer', CUSTOMER: 'Mijoz' } as const;
export const PRODUCT_STATUS = { DRAFT: 'Qoralama', ACTIVE: 'Sotuvda', ARCHIVED: 'Arxivda' } as const;
export const GENDER = { WOMEN: 'Ayollar', MEN: 'Erkaklar', UNISEX: 'Uniseks', COUPLE: 'Juftlik' } as const;

/** Faqat panelda chiqadigan xato matnlari (`errors` bo'limiga qo'shiladi) */
export const ADMIN_ERRORS: Record<string, string> = {
  badLink: '/ yoki https:// bilan boshlansin', slug: 'Faqat kichik lotin harflari, raqam va chiziqcha', needVariant: 'Faol variant kerak', needImage: 'Rasm kerak', needFrames: 'Kamida 12 kadr kerak',
  oldPrice: 'Eski narx hozirgisidan katta bo‘lsin', metalCode: 'Konstruktor uchun kod YELLOW, WHITE yoki ROSE bo‘lsin', widthRange: 'En 0,5 mm qadam bilan, kattasi kichigidan kam bo‘lmasin', badParent: 'Bu kategoriyani yuqori qilib bo‘lmaydi',
  stockChanged: 'Qoldiq shu orada o‘zgargan. Sahifani yangilang.', productIncomplete: 'Sotuvga chiqarish uchun rasm va faol variant kerak', soldProduct: 'Sotilgan mahsulot o‘chirilmaydi, uni arxivlang', inUse: 'Bu yozuv ishlatilmoqda. O‘chirish o‘rniga yashiring.',
  cashOnly: 'Faqat to‘lanmagan naqd buyurtmani belgilash mumkin', notPaid: 'Bu buyurtma to‘lanmagan', selfPassword: 'O‘z parolingizni «Sozlamalar → Login va parol» bo‘limida almashtiring', selfRole: 'O‘z rolingizni pasaytira olmaysiz',
};
