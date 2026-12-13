import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Voice Tutor",
  description: "Talk to a 3D tutor about your document",
};

// TalkingHead imports bare "three" specifiers; the vendored copies live in public/vendor/three.
const importMap = {
  imports: {
    three: "/vendor/three/build/three.module.js",
    "three/addons/": "/vendor/three/examples/jsm/",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <script type="importmap" dangerouslySetInnerHTML={{ __html: JSON.stringify(importMap) }} />
      </head>
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100">{children}</body>
    </html>
  );
}
