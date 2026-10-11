export type SupportedLocale = 'en' | 'bn' | 'trp';

export interface Translations {
  common: {
    table: string;
    menu: string;
    dishes: string;
    dish: string;
    live: string;
    reconnecting: string;
    offline: string;
    backToMenu: string;
    browseMenu: string;
    checkAgain: string;
    poweredBy: string;
    contactStaff: string;
  };
  restaurant: {
    closedTitle: string;
    closedMessage: string;
    closedAdvice: string;
    invalidTableTitle: string;
    invalidTableMessage: string;
    invalidTableAdvice: string;
    searchPlaceholder: string;
    vegOnly: string;
    soldOut: string;
    noDishesFound: string;
    adjustFilters: string;
  };
  item: {
    add: string;
    addToCart: string;
    updateCart: string;
    instructionsLabel: string;
    instructionsPlaceholder: string;
    soldOutNotice: string;
  };
  cart: {
    title: string;
    viewCart: string;
    item: string;
    items: string;
    emptyCartTitle: string;
    emptyCartDesc: string;
    addCookingNote: string;
    specialRequestLabel: string;
    specialRequestPlaceholder: string;
    subtotal: string;
    tax: string;
    estimatedTotal: string;
    disclaimer: string;
    placeOrder: string;
    placingOrder: string;
    orderPlacedTitle: string;
    orderPlacedSubtitle: string;
  };
  stepper: {
    new: string;
    accepted: string;
    preparing: string;
    ready: string;
    served: string;
  };
  orders: {
    title: string;
    orderNo: string;
    time: string;
    newTitle: string;
    newSub: string;
    acceptedTitle: string;
    acceptedSub: string;
    prepTitle: string;
    prepSub: string;
    readyTitle: string;
    readySub: string;
    servedTitle: string;
    servedSub: string;
    rejectedTitle: string;
    rejectedSub: string;
    cancelledTitle: string;
    cancelledSub: string;
    restaurantNote: string;
    cancelOrder: string;
    cancelDialogTitle: string;
    cancelDialogDesc: string;
    keepOrder: string;
    confirmCancel: string;
    cancelling: string;
    noOrdersTitle: string;
    noOrdersDesc: string;
    orderMoreDishes: string;
  };
  errors: {
    itemUnavailableTitle: string;
    itemUnavailableDesc: string;
    restaurantClosedTitle: string;
    restaurantClosedDesc: string;
    tooManyOrdersTitle: string;
    tooManyOrdersDesc: string;
    rateLimitedTitle: string;
    rateLimitedDesc: string;
    noInternetTitle: string;
    noInternetDesc: string;
    generalTitle: string;
    generalDesc: string;
  };
}

export const translations: Record<SupportedLocale, Translations> = {
  en: {
    common: {
      table: 'Table',
      menu: 'Menu',
      dishes: 'dishes',
      dish: 'dish',
      live: 'Live',
      reconnecting: 'Reconnecting…',
      offline: 'No Internet Connection',
      backToMenu: 'Back to Menu',
      browseMenu: 'Browse Menu',
      checkAgain: 'Check Again',
      poweredBy: 'Powered by DirectDish',
      contactStaff: 'Contact restaurant staff for immediate service',
    },
    restaurant: {
      closedTitle: 'Kitchen Not Accepting Orders',
      closedMessage: 'This restaurant is currently closed or has temporarily paused incoming orders.',
      closedAdvice: 'Please check with your server or a restaurant staff member for operating hours.',
      invalidTableTitle: 'Invalid Table QR Code',
      invalidTableMessage: 'This table QR code is inactive, expired, or was scanned incorrectly.',
      invalidTableAdvice: 'Please call your waiter or a staff member to provide an updated QR code or place your order directly.',
      searchPlaceholder: 'Search dishes...',
      vegOnly: 'Veg Only',
      soldOut: 'Sold out',
      noDishesFound: 'No dishes found',
      adjustFilters: 'Try adjusting your search query or vegetarian filter.',
    },
    item: {
      add: 'Add',
      addToCart: 'Add to Cart',
      updateCart: 'Update Cart',
      instructionsLabel: 'Cooking instructions or special notes',
      instructionsPlaceholder: 'e.g. Less spicy, make it extra crispy, no onions...',
      soldOutNotice: 'This item is currently sold out',
    },
    cart: {
      title: 'Your Table Order',
      viewCart: 'View cart',
      item: 'item',
      items: 'items',
      emptyCartTitle: 'Your cart is empty',
      emptyCartDesc: 'Explore our menu and tap "Add" on any dish to place an order.',
      addCookingNote: '+ Add cooking note',
      specialRequestLabel: 'Any special request for the kitchen?',
      specialRequestPlaceholder: 'e.g. Bring water first, bring all starters together...',
      subtotal: 'Subtotal',
      tax: 'Taxes & Restaurant Charges',
      estimatedTotal: 'Estimated Total',
      disclaimer: 'Estimated total. Your final bill will be given by the restaurant.',
      placeOrder: 'Place Order',
      placingOrder: 'Placing Order...',
      orderPlacedTitle: 'Order Placed!',
      orderPlacedSubtitle: 'Sent straight to the kitchen. View live preparation status on your screen.',
    },
    stepper: {
      new: 'New',
      accepted: 'Accepted',
      preparing: 'Preparing',
      ready: 'Ready',
      served: 'Served',
    },
    orders: {
      title: 'Your Orders',
      orderNo: 'Order',
      time: 'Placed at',
      newTitle: 'Order Received',
      newSub: 'Waiting for the kitchen team to confirm and accept',
      acceptedTitle: 'Order Confirmed',
      acceptedSub: 'The kitchen has accepted your ticket and scheduled prep',
      prepTitle: 'Your food is being prepared',
      prepSub: 'The chef is currently cooking your dishes with care',
      readyTitle: 'Ready! It will be served shortly',
      readySub: 'Dishes are freshly plated and heading to your table',
      servedTitle: 'Order Served',
      servedSub: 'Bon appétit! We hope you enjoy your meal',
      rejectedTitle: 'Order Could Not Be Accepted',
      rejectedSub: 'The kitchen had to decline this ticket',
      cancelledTitle: 'Order Cancelled',
      cancelledSub: 'Cancelled upon your request',
      restaurantNote: 'Restaurant Note:',
      cancelOrder: 'Cancel order',
      cancelDialogTitle: 'Cancel this order?',
      cancelDialogDesc: 'Are you sure you want to cancel this order? Once the kitchen accepts your ticket, it cannot be cancelled.',
      keepOrder: 'Keep Order',
      confirmCancel: 'Yes, Cancel',
      cancelling: 'Cancelling…',
      noOrdersTitle: 'No active orders at this table',
      noOrdersDesc: 'You do not have any placed orders yet in this session. Tap below to browse the menu.',
      orderMoreDishes: 'Order more dishes',
    },
    errors: {
      itemUnavailableTitle: 'Dish Sold Out',
      itemUnavailableDesc: 'was removed from your cart because it just ran out of stock.',
      restaurantClosedTitle: 'Restaurant Closed',
      restaurantClosedDesc: 'The kitchen is not accepting new orders at this moment.',
      tooManyOrdersTitle: 'Orders Pending',
      tooManyOrdersDesc: 'Please wait for the restaurant staff to accept your previous orders before placing another.',
      rateLimitedTitle: 'Please Wait a Moment',
      rateLimitedDesc: 'Too many orders placed recently. Please wait a minute before ordering again.',
      noInternetTitle: 'Connection Issue',
      noInternetDesc: 'Unable to communicate with the restaurant server. Your cart is preserved — tap "Place Order" again to safely retry.',
      generalTitle: 'Unable to Process Order',
      generalDesc: 'An unexpected issue occurred. Please try again.',
    },
  },
  bn: {
    common: {
      table: 'টেবিল',
      menu: 'মেনু',
      dishes: 'খাবার',
      dish: 'খাবার',
      live: 'সরাসরি',
      reconnecting: 'পুনরায় সংযোগ হচ্ছে…',
      offline: 'ইন্টারনেট সংযোগ নেই',
      backToMenu: 'মেনুতে ফিরুন',
      browseMenu: 'মেনু দেখুন',
      checkAgain: 'আবার পরীক্ষা করুন',
      poweredBy: 'ডিরেক্টডিশ দ্বারা চালিত',
      contactStaff: 'সাহায্যের জন্য রেস্তোরাঁর কর্মীর সাথে কথা বলুন',
    },
    restaurant: {
      closedTitle: 'রান্নাঘর অর্ডার নিচ্ছে না',
      closedMessage: 'এই রেস্তোরাঁটি বর্তমানে বন্ধ রয়েছে অথবা সাময়িকভাবে অর্ডার নেওয়া বন্ধ আছে।',
      closedAdvice: 'কাজের সময়সূচী জানতে অনুগ্রহ করে কর্মীর সাহায্য নিন।',
      invalidTableTitle: 'অবৈধ টেবিল কিউআর কোড',
      invalidTableMessage: 'এই কিউআর কোডটি নিষ্ক্রিয়, মেয়াদোত্তীর্ণ বা ভুলভাবে স্ক্যান হয়েছে।',
      invalidTableAdvice: 'একটি নতুন কিউআর কোডের জন্য বা সরাসরি অর্ডারের জন্য কর্মীকে বলুন।',
      searchPlaceholder: 'খাবার খুঁজুন...',
      vegOnly: 'কেবল নিরামিষ',
      soldOut: 'শেষ হয়ে গেছে',
      noDishesFound: 'কোনো খাবার পাওয়া যায়নি',
      adjustFilters: 'অনুগ্রহ করে অন্য শব্দ দিয়ে অনুসন্ধান করুন।',
    },
    item: {
      add: 'যোগ করুন',
      addToCart: 'কার্টে যোগ করুন',
      updateCart: 'কার্ট আপডেট করুন',
      instructionsLabel: 'রান্নার বিশেষ নির্দেশ',
      instructionsPlaceholder: 'যেমন কম ঝাল, পেঁয়াজ ছাড়া...',
      soldOutNotice: 'এই খাবারটি বর্তমানে শেষ হয়ে গেছে',
    },
    cart: {
      title: 'আপনার টেবিল অর্ডার',
      viewCart: 'কার্ট দেখুন',
      item: 'আইটেম',
      items: 'আইটেম',
      emptyCartTitle: 'আপনার কার্ট খালি',
      emptyCartDesc: 'মেনু থেকে আপনার পছন্দের খাবার যোগ করুন।',
      addCookingNote: '+ রান্নার নির্দেশ যোগ করুন',
      specialRequestLabel: 'রান্নাঘরের জন্য কোনো বিশেষ অনুরোধ?',
      specialRequestPlaceholder: 'যেমন আগে জল দিন, সব খাবার একসাথে আনুন...',
      subtotal: 'সাবটোটাল',
      tax: 'কর ও সার্ভিস চার্জ',
      estimatedTotal: 'আনুমানিক মোট',
      disclaimer: 'আনুমানিক মোট। আপনার চূড়ান্ত বিল রেস্তোরাঁ থেকে প্রদান করা হবে।',
      placeOrder: 'অর্ডার পাঠান',
      placingOrder: 'অর্ডার পাঠানো হচ্ছে...',
      orderPlacedTitle: 'অর্ডার সম্পন্ন হয়েছে!',
      orderPlacedSubtitle: 'সরাসরি রান্নাঘরে পাঠানো হয়েছে। লাইভ স্ট্যাটাস দেখতে থাকুন।',
    },
    stepper: {
      new: 'নতুন',
      accepted: 'গৃহীত',
      preparing: 'রান্না হচ্ছে',
      ready: 'প্রস্তুত',
      served: 'পরিবেশিত',
    },
    orders: {
      title: 'আপনার অর্ডারসমূহ',
      orderNo: 'অর্ডার',
      time: 'সময়',
      newTitle: 'অর্ডার জমা হয়েছে',
      newSub: 'রান্নাঘর কর্তৃক নিশ্চিতকরণের অপেক্ষায়',
      acceptedTitle: 'অর্ডার নিশ্চিত হয়েছে',
      acceptedSub: 'রান্নাঘর আপনার অর্ডার গ্রহণ করেছে',
      prepTitle: 'খাবার রান্না হচ্ছে',
      prepSub: 'শেফ যত্নসহকারে আপনার খাবার প্রস্তুত করছেন',
      readyTitle: 'খাবার প্রস্তুত! শীঘ্রই পরিবেশন করা হবে',
      readySub: 'খাবার সাজানো হয়েছে এবং আপনার টেবিলে আসছে',
      servedTitle: 'অর্ডার পরিবেশন সম্পন্ন',
      servedSub: 'উপভোগ করুন আপনার খাবার',
      rejectedTitle: 'অর্ডার গ্রহণ করা সম্ভব হয়নি',
      rejectedSub: 'রেস্তোরাঁ এই অর্ডারটি গ্রহণ করতে পারেনি',
      cancelledTitle: 'অর্ডার বাতিল করা হয়েছে',
      cancelledSub: 'আপনার অনুরোধে বাতিল হয়েছে',
      restaurantNote: 'রেস্তোরাঁর বার্তা:',
      cancelOrder: 'অর্ডার বাতিল করুন',
      cancelDialogTitle: 'অর্ডারটি বাতিল করতে চান?',
      cancelDialogDesc: 'আপনি কি নিশ্চিত? একবার রান্নাঘর গ্রহণ করলে অর্ডার বাতিল করা যাবে না।',
      keepOrder: 'অর্ডার রাখুন',
      confirmCancel: 'হ্যাঁ, বাতিল করুন',
      cancelling: 'বাতিল হচ্ছে…',
      noOrdersTitle: 'এই টেবিলে কোনো সক্রিয় অর্ডার নেই',
      noOrdersDesc: 'এখনও কোনো খাবার অর্ডার করা হয়নি। মেনু দেখতে নিচের বোতাম চাপুন।',
      orderMoreDishes: 'আরও খাবার অর্ডার করুন',
    },
    errors: {
      itemUnavailableTitle: 'খাবার শেষ হয়ে গেছে',
      itemUnavailableDesc: 'কার্ট থেকে সরানো হয়েছে কারণ খাবারটি শেষ হয়ে গেছে।',
      restaurantClosedTitle: 'রেস্তোরাঁ বন্ধ',
      restaurantClosedDesc: 'রান্নাঘর বর্তমানে নতুন অর্ডার নিচ্ছে না।',
      tooManyOrdersTitle: 'অর্ডার অপেক্ষায় রয়েছে',
      tooManyOrdersDesc: 'আগের অর্ডারগুলো গৃহীত হওয়া পর্যন্ত অপেক্ষা করুন।',
      rateLimitedTitle: 'কিছুক্ষণ অপেক্ষা করুন',
      rateLimitedDesc: 'অল্প সময়ে বেশি অনুরোধ হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।',
      noInternetTitle: 'ইন্টারনেট সমস্যা',
      noInternetDesc: 'সার্ভারে সংযোগ করা যাচ্ছে না। আপনার কার্ট সংরক্ষিত আছে — আবার চেষ্টা করুন।',
      generalTitle: 'অর্ডার প্রক্রিয়া করা যায়নি',
      generalDesc: 'একটি সমস্যা দেখা দিয়েছে। আবার চেষ্টা করুন।',
    },
  },
  trp: {
    common: {
      table: 'Table',
      menu: 'Menu',
      dishes: 'Cha-mung',
      dish: 'Cha-mung',
      live: 'Live',
      reconnecting: 'Kiphilmung…',
      offline: 'Internet Kwrwi',
      backToMenu: 'Menu-o Kiphildi',
      browseMenu: 'Menu Naidi',
      checkAgain: 'Kiphilkhe Naidi',
      poweredBy: 'DirectDish',
      contactStaff: 'Staff bai saidi',
    },
    restaurant: {
      closedTitle: 'Kitchen Tabuk Na-ya',
      closedMessage: 'Abo restaurant tabuk order na-ya tongo.',
      closedAdvice: 'Operating hours bagwi staff bai saidi.',
      invalidTableTitle: 'Invalid Table QR Code',
      invalidTableMessage: 'Taburno QR code khorokya.',
      invalidTableAdvice: 'Kwtal QR code-ni bagwi staff bai saidi.',
      searchPlaceholder: 'Cha-mung naidi...',
      vegOnly: 'Veg Only',
      soldOut: 'Payakhar',
      noDishesFound: 'Cha-mung man-liya',
      adjustFilters: 'Gubun cha-mung naidi.',
    },
    item: {
      add: 'Khap',
      addToCart: 'Cart-o Khap',
      updateCart: 'Cart Update Khladi',
      instructionsLabel: 'Special notes',
      instructionsPlaceholder: 'Notes (e.g. Bindu kwbang yasi)...',
      soldOutNotice: 'Abo cha-mung payakhar',
    },
    cart: {
      title: 'Table Order',
      viewCart: 'Cart Naidi',
      item: 'item',
      items: 'items',
      emptyCartTitle: 'Cart kwrwi',
      emptyCartDesc: 'Menu-o cha-mung naidi tei khapdi.',
      addCookingNote: '+ Special note khapdi',
      specialRequestLabel: 'Kitchen-ni bagwi special request?',
      specialRequestPlaceholder: 'Instructions...',
      subtotal: 'Subtotal',
      tax: 'Taxes',
      estimatedTotal: 'Estimated Total',
      disclaimer: 'Estimated total. Final bill restaurant phano rwi tongo.',
      placeOrder: 'Order Khladi',
      placingOrder: 'Order Khlaimani...',
      orderPlacedTitle: 'Order Placed!',
      orderPlacedSubtitle: 'Kitchen-o rikha.',
    },
    stepper: {
      new: 'Kwtal',
      accepted: 'Na-rukhar',
      preparing: 'Song-tongo',
      ready: 'Song-paiya',
      served: 'Chalaipaiya',
    },
    orders: {
      title: 'Nini Orders',
      orderNo: 'Order',
      time: 'Salo',
      newTitle: 'Order Man-kha',
      newSub: 'Kitchen na-ruksakhe khlai-phidi',
      acceptedTitle: 'Order Confirmed',
      acceptedSub: 'Kitchen order na-rukhar',
      prepTitle: 'Song-tongo',
      prepSub: 'Chef cha-mung song-tongo',
      readyTitle: 'Ready wngkha! Tabuk rwi phainai',
      readySub: 'Dishes plated wngkha',
      servedTitle: 'Order Served',
      servedSub: 'Cha-khladi!',
      rejectedTitle: 'Order Could Not Be Accepted',
      rejectedSub: 'Kitchen na-ya wngkha',
      cancelledTitle: 'Order Cancelled',
      cancelledSub: 'Cancelled wngkha',
      restaurantNote: 'Restaurant Note:',
      cancelOrder: 'Cancel order',
      cancelDialogTitle: 'Order Cancel Khlaimu?',
      cancelDialogDesc: 'Order cancel khlaimu de?',
      keepOrder: 'Tongthung',
      confirmCancel: 'Cancel Khladi',
      cancelling: 'Cancelling…',
      noOrdersTitle: 'Tabuk order kwrwi',
      noOrdersDesc: 'Order khlai-ya kho. Menu naidi.',
      orderMoreDishes: 'Arphano order khladi',
    },
    errors: {
      itemUnavailableTitle: 'Cha-mung Payakhar',
      itemUnavailableDesc: 'Cart-ni cha-mung payakhar.',
      restaurantClosedTitle: 'Restaurant Kiphilai Tong',
      restaurantClosedDesc: 'Kitchen tabuk order na-ya.',
      tooManyOrdersTitle: 'Orders Pending',
      tooManyOrdersDesc: 'Kitchen order na-ruksakhe khlai-phidi.',
      rateLimitedTitle: 'Kwlaikhe Naidi',
      rateLimitedDesc: 'Kwlaikhe arphano try khladi.',
      noInternetTitle: 'Internet Connection Kwrwi',
      noInternetDesc: 'Internet kwrwi. Safe-o cart tongo.',
      generalTitle: 'Unable to Process',
      generalDesc: 'Problem wngkha. Arphano try khladi.',
    },
  },
};

export const defaultLocale: SupportedLocale = 'en';
export const locales: SupportedLocale[] = ['en', 'bn', 'trp'];

export function getTranslations(locale: SupportedLocale = 'en'): Translations {
  return translations[locale] || translations.en;
}
