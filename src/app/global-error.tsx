"use client";
import "./globals.css";
import { ErrorScreen } from "@/components/ErrorScreen";

// The root layout itself failed: the error screen in a bare page.
export default function GlobalError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body className="bg-slate-50">
        <ErrorScreen {...props} />
      </body>
    </html>
  );
}
