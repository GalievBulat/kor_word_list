import { createRoot } from "https://esm.sh/react-dom@18.3.1/client";
import { jsx } from "https://esm.sh/react@18.3.1/jsx-runtime";
import * as React from "https://esm.sh/react@18.3.1";
import { App } from "./App.js";

createRoot(document.getElementById("root")).render(
        jsx(React.StrictMode, { children: jsx(App, {}) })
);
