// The live site: a shared page for a customer, or Orma itself.
import React from "react";
import { createRoot } from "react-dom/client";
import { Root, SharedPage } from "./site.jsx";

const shared = /^\/p\/([\w-]{32})$/.exec(location.pathname);
createRoot(document.getElementById("root")).render(shared ? <SharedPage token={shared[1]}/> : <Root/>);
