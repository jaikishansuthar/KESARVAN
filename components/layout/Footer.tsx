import { Analytics } from "@/app/analytics";
import { Form } from "@/app/forms";
import { brand, nav } from "@/lib/data";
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
      <div className="footer-newsletter">
        <strong>Sweet updates</strong>
        <Form action="newsletter" fields={["email"]} label="Subscribe">
          <label>
            <input type="checkbox" name="consent" required /> I agree to receive
            offers
          </label>
        </Form>
      </div>
      <small className="footer-credits">
        <span>
          {brand} &copy; {new Date().getFullYear()} | All rights reserved.
        </span>
        <div>
          <span>Made by{" "}</span>
          {/* <a
            href="https://jaikishan.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="no-underline"
          > */}
          <span className="text-[#F9D497] no-underline ">JaiDev</span>
          {/* </a> */}
        </div>
      </small>
    </footer>
  );
}
