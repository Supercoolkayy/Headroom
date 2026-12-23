import { lazy, Suspense, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter/index.css";
import "@fontsource/dm-mono/latin-400.css";
import "./style.css";
const Guided = lazy(() => import("./Guided"));
const Live = lazy(() => import("./Live"));
function App() {
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    const update = () => {
      setRoute(location.hash);
      scrollTo(0, 0);
    };
    addEventListener("hashchange", update);
    return () => removeEventListener("hashchange", update);
  }, []);
  return (
    <Suspense
      fallback={
        <div className="wrap wait" role="status">
          Opening Headroom…
        </div>
      }
    >
      {route.startsWith("#/testnet") ? <Live key={route} path={route.split("/").slice(2)} /> : <Guided />}
    </Suspense>
  );
}
const root = document.getElementById("root");
if (!root) throw Error("App root missing");
createRoot(root).render(<App />);
