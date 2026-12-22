import Link from "next/link";
import { Planner } from "../components/float/planner";

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#planner">Skip to planner</a>
      <header className="site-header">
        <div className="site-header-inner">
          <Link className="brand" href="/" aria-label="Float home"><span aria-hidden="true" className="brand-mark" />Float</Link>
          <nav aria-label="Plan sections">
            <a href="#costs">Costs</a>
            <a href="#weeks">Week by week</a>
          </nav>
        </div>
      </header>
      <main id="planner"><Planner /></main>
    </>
  );
}
