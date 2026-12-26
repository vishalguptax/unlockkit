import { LockConfig } from "unlockkit/react";

export const metadata = { title: "UnlockKit fixture" };

// Imports from a server component, which works only if the package marks itself as client code.
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>
        <LockConfig after="1m" appName="Fixture">
          {children}
        </LockConfig>
      </body>
    </html>
  );
}
