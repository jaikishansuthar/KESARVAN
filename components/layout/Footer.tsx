import { Analytics } from "@/app/analytics";
import { Form } from "@/app/forms";
import { nav } from "@/lib/data";
import { demo } from "@/lib/db";
import { Logo } from "./Logo";
import { links, policies } from "./navigation";
export function Footer({ contact }: { contact: string }) {
  return (
    <footer>
      <div>
        <Logo />
        <p>
          {demo
            ? "Development preview · Sample products and generated photography."
            : contact}
        </p>
      </div>
      <div>
        <strong>Shop</strong>
        {links(Object.values(nav).slice(0, 6))}
      </div>
      <div>
        <strong>Help</strong>
        {links(["contact", "track-order", "faq", "store-locator", "about"])}
      </div>
      <div>
        <strong>Policies</strong>
        {(process.env.GA_ID || process.env.CLARITY_ID) && (
          <Analytics ga={process.env.GA_ID} clarity={process.env.CLARITY_ID} />
        )}
        {links(policies)}
      </div>
      <div>
        <strong>Sweet updates</strong>
        <Form action="newsletter" fields={["email"]} label="Subscribe">
          <label>
            <input type="checkbox" name="consent" required /> I agree to receive
            offers
          </label>
        </Form>
      </div>
    </footer>
  );
}
