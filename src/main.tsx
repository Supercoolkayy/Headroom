import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "@fontsource/dm-mono/latin-400.css";
import "./style.css";
import "./brand.css";
import "./work.css";
const Home = lazy(() => import("./Home"));
const Guided = lazy(() => import("./Guided"));
const Live = lazy(() => import("./Live"));
const PrivacyLab = lazy(() => import("./PrivacyLab"));
const Judges = lazy(() => import("./Judges"));
function App() {
  const [route, setRoute] = useState(location.hash);
  const live = route.startsWith("#/testnet");
  const [, page, scene] = route.split("/");
  const demo = page === "demo";
  const lab = page === "privacy-lab";
  const tour = page === "judges";
  useEffect(() => {
    const update = () => {
      setRoute(location.hash);
      scrollTo(0, 0);
    };
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    document.title =
      "Headroom · " +
      (live
        ? "BSC testnet"
        : lab
          ? "Privacy Lab"
          : tour
            ? "Judge walkthrough"
            : demo
              ? "Guided example"
              : "Private invoice financing");
  }, [live, demo, lab, tour]);
  return (
    <Suspense
      fallback={
        <div className="wrap wait" role="status">
          Opening Headroom…
        </div>
      }
    >
      {live ? (
        <Live key={route} path={route.split("/").slice(2)} />
      ) : lab ? (
        <PrivacyLab key={route} />
      ) : tour ? (
        <Judges scene={scene} />
      ) : demo ? (
        <Guided key={route} scene={scene} />
      ) : (
        <Home />
      )}
    </Suspense>
  );
}
const root = document.getElementById("root");
if (!root) throw Error("App root missing");
createRoot(root).render(<App />);
