import Link from "@/components/layout/StoreLink";
export const titleFor = (s: string) =>
  s
    .split("/")
    .pop()!
    .replaceAll("-", " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());
export const policies = [
  "privacy-policy",
  "terms-and-conditions",
  "shipping-policy",
  "refund-policy",
  "cancellation-policy",
];
export const links = (paths: string[]) =>
  paths.map((path) => (
    <Link key={path} href={"/" + path}>
      {titleFor(path)}
    </Link>
  ));
