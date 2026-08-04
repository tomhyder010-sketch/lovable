import React from "react";
import ReactDOM from "react-dom/client";
import { createHashRouter, RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import "./index.css";
import SetterEod from "./pages/SetterEod";
import CloserEod from "./pages/CloserEod";
import ClientEod from "./pages/ClientEod";
import AdminLayout from "./pages/admin/AdminLayout";
import SetterOverview from "./pages/admin/SetterOverview";
import CloserOverview from "./pages/admin/CloserOverview";
import ClientsList from "./pages/admin/ClientsList";
import ClientOverview from "./pages/admin/ClientOverview";

import { CLIENT_FORM_PATH, CLOSER_FORM_PATH, DASHBOARD_PATH } from "./lib/paths";

// Hash router so the site works on any static host (GitHub Pages included)
// without server-side redirect rules. The root is the setter-facing form;
// the closer form and the dashboard live on their own paths from lib/paths.ts.
const router = createHashRouter([
  { path: "/", element: <SetterEod /> },
  { path: CLOSER_FORM_PATH, element: <CloserEod /> },
  { path: CLIENT_FORM_PATH, element: <ClientEod /> },
  {
    path: DASHBOARD_PATH,
    element: <AdminLayout />,
    children: [
      { index: true, element: <SetterOverview /> },
      { path: "closers", element: <CloserOverview /> },
      { path: "clients", element: <ClientsList /> },
      { path: "clients/:client", element: <ClientOverview /> },
    ],
  },
  { path: "*", element: <SetterEod /> },
]);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Toaster theme="dark" richColors position="top-center" />
    <RouterProvider router={router} />
  </React.StrictMode>
);
