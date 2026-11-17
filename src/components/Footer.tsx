import { useI18n } from "@/i18n";
import { site } from "@/data/site";
import Logo from "./Logo";
import LangSwitch from "./LangSwitch";
import { NAV } from "./Header";

export default function Footer() {
  const { t } = useI18n();

  return (
    <footer className="bg-ink text-linen">
      <div className="wrap border-t border-linen/15 py-14 md:py-16">
        <div className="flex flex-col gap-12 md:flex-row md:items-start md:justify-between">
          <Logo variant="full" className="h-11 w-auto self-start md:h-12" />
          <nav aria-label="Footer">
            <ul className="grid grid-cols-2 gap-x-12 gap-y-3 md:flex md:gap-10">
              {NAV.map((id) => (
                <li key={id}>
                  <a href={`/#${id}`} className="label nav-line text-linen/75 hover:text-linen">
                    {t.nav[id]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-14 flex flex-col-reverse gap-6 border-t border-linen/10 pt-6 md:flex-row md:items-center md:justify-between">
          <p className="label text-linen/45">
            © {new Date().getFullYear()} {site.company}. {t.footer.rights}
          </p>
          <div className="flex items-center justify-between gap-10">
            <LangSwitch className="-ml-1.5 text-linen/80" />
            <a href="#top" className="label link-line text-linen/75">
              {t.footer.top}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
