import React from "react";
import ReactDOM from "react-dom/client";
import { Page } from "./Page.jsx";
import "../index.css";

// Which area this page is for: set on <body> in its HTML file.
const area = document.body.dataset.area;
const root = document.getElementById("root");
const page = (
  <React.StrictMode>
    <Page area={area} />
  </React.StrictMode>
);

if (root.hasChildNodes()) ReactDOM.hydrateRoot(root, page);
else ReactDOM.createRoot(root).render(page);
