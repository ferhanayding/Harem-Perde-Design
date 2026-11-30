import type { AppProps } from "next/app";
import type { NextPage } from "next";
import { Cormorant_Garamond, Mulish } from "next/font/google";
import { I18nProvider } from "@/i18n";
import Layout from "@/components/Layout";
import "@/styles/globals.css";

const serif = Cormorant_Garamond({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["300", "400", "500"],
  display: "swap",
});

// The site is in Azerbaijani first: a typeface without "ə" (Jost, Outfit, Rubik ...) does not work here.
const sans = Mulish({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
});

/** Pages that render without the site header/footer (e.g. the Instagram link page). */
export type PageWithOptions = NextPage & { standalone?: boolean };

export default function App({ Component, pageProps }: AppProps & { Component: PageWithOptions }) {
  return (
    <I18nProvider>
      <style jsx global>{`
        :root {
          --font-serif: ${serif.style.fontFamily};
          --font-sans: ${sans.style.fontFamily};
        }
      `}</style>
      {Component.standalone ? (
        <Component {...pageProps} />
      ) : (
        <Layout>
          <Component {...pageProps} />
        </Layout>
      )}
    </I18nProvider>
  );
}
