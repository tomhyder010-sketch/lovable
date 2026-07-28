import React from "react";
import ReactDOM from "react-dom/client";
import { createHashRouter, RouterProvider } from "react-router-dom";
import { Toaster } from "sonner";
import "./index.css";
import SetterEod from "./pages/SetterEod";
import CloserEod from "./pages/CloserEod";
import AdminLayout from "./pages/admin/AdminLayout";
import SetterOverview from "./pages/admin/SetterOverview";
import CloserOverview from "./pages/admin/CloserOverview";

import { CLOSER_FORM_PATH, DASHBOARD_PATH } from "./lib/paths";

// Hash router so the site works on any static host (GitHub Pages included)
// without server-side redirect rules. The root is the setter-facing form;
// the closer form and the dashboard live on their own paths from lib/paths.ts.
const router = createHashRouter([
  { path: "/", element: <SetterEod /> },
  { path: CLOSER_FORM_PATH, element: <CloserEod /> },
  {
    path: DASHBOARD_PATH,
    element: <AdminLayout />,
    children: [
      { index: true, element: <SetterOverview /> },
      { path: "closers", element: <CloserOverview /> },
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
