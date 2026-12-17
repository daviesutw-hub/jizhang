import { createRoot } from "react-dom/client";

import RootLayout from "@/app/_layout";

const root = document.getElementById("root");
if (!root) throw new Error("找不到網站根節點 #root");

createRoot(root).render(<RootLayout />);
