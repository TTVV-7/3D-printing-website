import React from "react";
import ReactDOM from "react-dom/client";
import { Page } from "./Page.jsx";
import "../index.css";

// Every guide and project page is a copy of guides/index.html; which one this
// is comes from the address.
const path = window.location.pathname.replace(/\/?(index\.html)?$/, "/");
const root = document.getElementById("root");
const page = (
  <React.StrictMode>
    <Page path={path} />
  </React.StrictMode>
);

if (root.hasChildNodes()) ReactDOM.hydrateRoot(root, page);
else ReactDOM.createRoot(root).render(page);
