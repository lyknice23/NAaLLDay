import { createServerFn } from "@tanstack/react-start";
import { appleSignInEnabled } from "./server";

export type AuthProviderAvailability = { apple: boolean };

/**
 * Optional sign-in providers this deployment really has credentials for.
 *
 * The login page hides Apple unless the server can complete an Apple sign-in,
 * so a deploy without the Apple OAuth app never shows a button that cannot
 * work (a dead sign-in button fails App Store review).
 */
export const getAuthProviderAvailability = createServerFn({ method: "GET" }).handler(
  async (): Promise<AuthProviderAvailability> => ({ apple: appleSignInEnabled }),
);
