import Seo from "@/components/Seo";
import Hero from "@/components/Hero";
import Intro from "@/components/Intro";
import Projects from "@/components/Projects";
import Collection from "@/components/Collection";
import References from "@/components/References";
import About from "@/components/About";
import Process from "@/components/Process";
import Contact from "@/components/Contact";

export default function Home() {
  return (
    <>
      <Seo />
      <Hero />
      <Intro />
      <Projects />
      <Collection />
      <References />
      <About />
      <Process />
      <Contact />
    </>
  );
}
