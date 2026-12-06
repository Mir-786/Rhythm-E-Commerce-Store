import Storefront from "@/components/storefront";

// Keep client-side storefront routes addressable on direct navigation and refresh.
export const dynamic = "force-dynamic";

export default function StorefrontRoute() {
  return <Storefront />;
}
