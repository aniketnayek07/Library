import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./App";
import { getSharedPlatformConfig } from "@/shared-platform/config";
import "./index.css";

const config = getSharedPlatformConfig(import.meta.env);
const root = createRoot(document.getElementById("root")!);

if (config.enabled) {
  void import("@/shared-platform/SharedPlatformApp").then(
    ({ SharedPlatformApp }) => {
      root.render(
        <StrictMode>
          <SharedPlatformApp config={config} />
        </StrictMode>,
      );
    },
  );
} else {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
