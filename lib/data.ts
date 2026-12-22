export const brand = "KESARVAN";
export const categories = [
  "Traditional Sweets",
  "Bikaneri Namkeen",
  "Dry Fruit Sweets",
  "Gift Hampers",
  "Premium Dry Fruits",
  "Bengali Sweets",
  "Desi Ghee Sweets",
  "Bhujia & Sev",
  "Cookies & Bakery",
  "Papad & Pickles",
  "Sugar-Free Collection",
  "Festive Specials",
];
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
export const pics = [0, 2, 1, 3, 4, 5, 15, 12, 13, 14, 7, 8];
export const nav: Record<string, string> = {
  Shop: "shop",
  Sweets: "sweets",
  Namkeen: "namkeen",
  "Dry Fruits": "dry-fruits",
  "Gift Hampers": "gift-hampers",
  "Festive Collection": "festive-specials",
  "Our Story": "about",
  Contact: "contact",
};
export const festivals = [
  "Diwali",
  "Holi",
  "Raksha Bandhan",
  "Eid",
  "Christmas",
  "Wedding Season",
  "New Year",
  "Navratri",
];
export const content: Record<string, string> = {
  announcement: "Free shipping on orders above ₹999",
  headline: "Tradition in Every Bite",
  description:
    "Discover the rich flavours of Bikaner through handcrafted sweets, crispy namkeen and thoughtfully curated gifts.",
  hero: "/hero.webp",
  about:
    "Bikaner’s sweet shops bring two very different pleasures to the same counter. A delicate diamond of kaju katli melts away in a moment. A handful of bhujia crackles with spice. Our collection celebrates both sides of that tradition.",
  "shipping-policy":
    "Standard delivery costs ₹79. Orders above ₹999 ship free. Check your pincode before ordering.",
  "refund-policy":
    "Contact us with your order reference and details of the issue to request a refund review.",
  "cancellation-policy":
    "Request cancellation through Contact before dispatch. Include your order reference.",
  "privacy-policy":
    "We store order and contact information to fulfil purchases and respond to enquiries. Newsletter signup is optional.",
  "terms-and-conditions":
    "This demonstration store is for testing only. Sample orders will not be dispatched.",
  "How can I track my order?":
    "Open Track order with the reference and email used at checkout.",
  "Can I order sweets for a wedding?":
    "Send your date, destination and quantity through Bulk orders to discuss a selection.",
  "How do I check allergens?":
    "Confirm the exact recipe and cross-contact information with the shop before purchasing. Demonstration labels are illustrative only.",
};
export type Variant = {
  sku: string;
  grams: number;
  price: number;
  stock: number;
};
export type Product = {
  slug: string;
  name: string;
  category: number;
  image: number | string;
  description: string;
  ingredients: string;
  allergens: string;
  storage: string;
  life: string;
  variants: Variant[];
  rating: number;
  reviews: number;
};
export type DeliveryAddress = {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pin: string;
};
// Older accounts saved only a street address.
export type SavedAddress = DeliveryAddress | string;
export type Item = { sku: string; qty: number };
export const money = (n: number) => "₹" + (n / 100).toLocaleString("en-IN");
export const seeds = `Kaju Katli|2|1|340|Cashew, sugar
Motichoor Ladoo|0|0|210|Gram flour, ghee, sugar
Bikaneri Bhujia|1|2|95|Moth bean flour, spices
Royal Sweet Box|3|3|795|Cashew, milk, sugar
Gulab Jamun|5|5|180|Milk solids, sugar
Rasgulla|5|6|155|Chhena, sugar
Rajbhog|5|6|190|Chhena, saffron
Pista Roll|2|7|390|Pistachios, cashew
Ghewar|6|8|275|Wheat, ghee
Soan Papdi|0|9|135|Gram flour, sugar
Kesar Peda|0|10|215|Milk, saffron
Milk Cake|0|11|200|Milk, sugar
Kalakand|0|11|215|Milk, sugar
Balushahi|6|8|180|Wheat, ghee
Badam Barfi|2|1|365|Almonds, sugar
Malai Barfi|0|11|220|Milk, sugar
Mysore Pak|6|11|195|Ghee, gram flour
Besan Ladoo|6|15|190|Gram flour, ghee
Aloo Bhujia|7|2|90|Potato, spices
Moong Dal|1|12|110|Mung beans, salt
Khatta Meetha|1|12|105|Sev, raisins
Navratan Mixture|1|12|120|Peanuts, sev
Masala Peanuts|1|12|95|Peanuts, chilli
Ratlami Sev|7|2|99|Gram flour, pepper
Masala Mathri|1|13|105|Wheat, cumin
Chana Jor Garam|1|12|95|Chickpeas, spices
Panchratan Mixture|1|12|115|Peanuts, sev
Premium Dry Fruit Box|3|4|650|Almond, cashew
Traditional Celebration Box|3|3|590|Milk, cashew
Diwali Delight Hamper|11|3|890|Cashew, milk
Wedding Special Box|3|3|690|Pistachios, milk
Corporate Gift Box|3|3|560|Cashew, almonds
Roasted Almonds|4|4|320|Almonds
Salted Cashews|4|4|360|Cashew, salt
Royal Nut Mix|4|4|395|Pistachio, cashew, almond
Nankhatai|8|13|140|Wheat, butter
Jeera Biscuits|8|13|120|Wheat, cumin
Mango Pickle|9|14|125|Mango, mustard
Sugar-Free Pista Roll|10|7|420|Pistachios, stevia
Festive Ghewar|11|8|320|Ghee, wheat`
  .split("\n")
  .map((row, i) => {
    const [name, c, img, p, ingredients] = row.split("|");
    return {
      name,
      slug: slug(name),
      category: +c,
      image: +img,
      ingredients,
      description:
        name +
        " from our " +
        categories[+c] +
        " selection. A pairing of " +
        ingredients.toLowerCase().replace(", ", " and ") +
        ".",
      allergens: "Unverified • may contain nuts, milk, wheat and soy",
      storage: "Follow package instructions",
      life: "Unverified",
      variants: [250, 500, 1000, 2000].map((grams, j) => ({
        sku: "BK" + (100 + i) + "-" + grams,
        grams,
        stock: 20,
        price: +p * 100 * 2 ** j,
      })),
    };
  });
export function matches(p: Product, q: string) {
  const s = q
    .trim()
    .toLowerCase()
    .replace("laddu", "ladoo")
    .replace("mithai", "sweets")
    .replace("cashew fudge", "kaju katli");
  return (
    (p.name + " " + categories[p.category] + " " + p.ingredients)
      .toLowerCase()
      .includes(s) ||
    (s.length > 3 &&
      p.name
        .toLowerCase()
        .split(" ")
        .some((w) =>
          [...s].some(
            (_, i) =>
              w === s.slice(0, i) + s.slice(i + 1) ||
              w.slice(0, i) + w.slice(i + 1) === s ||
              (w.length === s.length &&
                w.slice(0, i) + w.slice(i + 1) ===
                  s.slice(0, i) + s.slice(i + 1)),
          ),
        ))
  );
}

export const localImage = /^\/(?:[\w-]+\/)*[\w-]+\.(?:avif|webp|png|jpe?g)$/i;
export const photo = (p: Product) =>
  typeof p.image === "number"
    ? "/" + p.image + ".webp"
    : localImage.test(p.image)
      ? p.image
      : "/0.webp";
