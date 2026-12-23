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
function App() {
  const [route, setRoute] = useState(location.hash);
  const live = route.startsWith("#/testnet");
  const demo = route === "#/demo";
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
      "Headroom · " + (live ? "BSC testnet" : demo ? "Guided example" : "Private invoice financing");
  }, [live, demo]);
  return (
    <Suspense
      fallback={
        <div className="wrap wait" role="status">
          Opening Headroom…
        </div>
      }
    >
      {live ? <Live key={route} path={route.split("/").slice(2)} /> : demo ? <Guided /> : <Home />}
    </Suspense>
  );
}
const root = document.getElementById("root");
if (!root) throw Error("App root missing");
createRoot(root).render(<App />);
