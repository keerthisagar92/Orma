// The standalone demo: made-up data only, opened straight from index.html.
import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app.jsx";
import { Workspace } from "./site.jsx";

createRoot(document.getElementById("root")).render(<App Workspace={Workspace}/>);
