"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, ArrowUp, ArrowDown, BadgeCheck, Box,
  Check, ChevronDown, ChevronRight, CircleHelp, Clock3, CreditCard, Gift,
  Heart, LayoutDashboard, LogIn, LogOut, Menu, Minus, PackageCheck, PackageOpen, Plus, MessageCircle, MessageSquare,
  Search, Share2, ShieldCheck, ShoppingBag, ShoppingCart, SlidersHorizontal,
  Sparkles, Truck, UserRound, X,
, AlertCircle} from "lucide-react";
import { getSupabase } from "@/lib/supabase";
import { STORE } from "@/lib/config";
import type { CartItem, Category, Order, OrderStatus, Product, Profile } from "@/lib/types";
import type { User } from "@supabase/supabase-js";

const CATEGORIES: { name: Category; sub: string; image: string; no: string }[] = [
  { name: "T-Shirts", sub: "Wear your point of view", image: "/demo/tee.svg", no: "01" },
  { name: "Mobile Covers", sub: "A little personality, every day", image: "/demo/cover.svg", no: "02" },
  { name: "Customize Gifts", sub: "Made personal. Made memorable.", image: "/demo/gift.svg", no: "03" },
];
const STATUSES: OrderStatus[] = ["Pending", "Confirmed", "Processing", "Packaged", "Shipped", "Delivered", "Cancelled"];
const money = (value: number) => new Intl.NumberFormat(STORE.locale, { style: "currency", currency: STORE.currency, maximumFractionDigits: 0 }).format(value || 0);
const dateText = (value: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export default function Storefront() {
  const supabase = useMemo(() => getSupabase(), []);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [allAdminProducts, setAllAdminProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<Category | "All">("All");
  const [search, setSearch] = useState("");
  const [screen, setScreen] = useState<"shop" | "orders" | "admin">("shop");
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "signup" | "recovery">("login");
  const [productOpen, setProductOpen] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [notice, setNotice] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [mobileNavClosing, setMobileNavClosing] = useState(false);
  const [cartClosing, setCartClosing] = useState(false);
  const [selectedQuantity, setSelectedQuantity] = useState(1);
  const [productLoading, setProductLoading] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [adminTab, setAdminTab] = useState<"orders" | "products">("orders");
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderStatus | "All">("All");
  const [adminProductCategory, setAdminProductCategory] = useState<Category>("T-Shirts");
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedCoverColor, setSelectedCoverColor] = useState("");
  const [variantErrors, setVariantErrors] = useState({ size: false, color: false, company: false, model: false, coverColor: false });
  const [customization, setCustomization] = useState("");
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [galleryDirection, setGalleryDirection] = useState<"next" | "previous">("next");
  const [adminImageUrls, setAdminImageUrls] = useState<string[]>([]);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  }, []);

  const loadProducts = useCallback(async (admin = false) => {
    if (!supabase) return;
    const { data, error } = await supabase.from("products").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false });
    if (error) { console.error(error); return; }
    const rows = (data || []) as Product[];
    setAllAdminProducts(rows);
    setProducts(admin ? rows.filter(p => p.is_active) : rows.filter(p => p.is_active));
  }, [supabase]);

  const loadUserData = useCallback(async (currentUser: User | null) => {
    if (!supabase || !currentUser) { setProfile(null); setOrders([]); return; }
    const { data: p } = await supabase.from("profiles").select("id,email,full_name,role").eq("id", currentUser.id).maybeSingle();
    const currentProfile = (p as Profile | null) || null;
    setProfile(currentProfile);
    const query = supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false });
    const { data: orderData, error } = currentProfile?.role === "admin" ? await query : await query.eq("user_id", currentUser.id);
    if (error) console.error(error);
    setOrders((orderData || []) as Order[]);
  }, [supabase]);

  const refresh = useCallback(async (currentUser = user) => {
    await Promise.all([loadProducts(), loadUserData(currentUser)]);
    setLoading(false);
  }, [loadProducts, loadUserData, user]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("rhythm-cart");
      if (saved) setCart(JSON.parse(saved) as CartItem[]);
    } catch { /* Ignore an invalid or unavailable local cart. */ }
    setCartHydrated(true);
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try { window.localStorage.setItem("rhythm-cart", JSON.stringify(cart)); }
    catch { /* Storage may be unavailable in private browsing. */ }
  }, [cart, cartHydrated]);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!alive) return;
      setUser(data.user);
      void refresh(data.user);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      void refresh(session?.user ?? null);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  // Initial auth subscription only; refresh is stable enough for the page session.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  useEffect(() => {
    if (loading) return;
    const path = window.location.pathname;
    if (path === "/orders") setScreen("orders");
    else if (path === "/admin") setScreen("admin");
    if (path.startsWith("/product/")) {
      const wanted = decodeURIComponent(path.split("/").filter(Boolean).at(-1) || "");
      const match = products.find(p => p.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") === wanted);
      if (match && !productOpen) openProductFromUrl(match);
    }
    const categoryPath = path.split("/")[2];
    if (path.startsWith("/category/") && categoryPath) {
      const match = CATEGORIES.find(c => c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") === categoryPath);
      if (match) setCategory(match.name);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, products]);

  function openProductFromUrl(product: Product) {
    setProductOpen(product); setGalleryIndex(0); setSelectedQuantity(1);
    setSelectedSize(""); setSelectedColor(""); setSelectedCoverColor(""); setCustomization("");
  }

  function changeGallery(delta: number) {
    if (!productOpen) return;
    const count = Math.max(1, productOpen.images?.length || 1);
    setGalleryDirection(delta >= 0 ? "next" : "previous");
    setGalleryIndex(index => (index + delta + count) % count);
  }

  // Treat drawers and dialogs as a browser-history layer so Android/browser Back closes them first.
  useEffect(() => {
    const activeOverlay = mobileNav || authOpen || cartOpen || checkoutOpen || productFormOpen;
    if (activeOverlay && window.history.state?.rhythmOverlay !== true) {
      window.history.pushState({ ...(window.history.state || {}), rhythmOverlay: true }, "", window.location.href);
    } else if (!activeOverlay && window.history.state?.rhythmOverlay === true) {
      const nextState = { ...(window.history.state || {}) };
      delete nextState.rhythmOverlay;
      window.history.replaceState(nextState, "", window.location.href);
    }
  }, [mobileNav, authOpen, cartOpen, checkoutOpen, productFormOpen]);

  useEffect(() => {
    const closeOverlayOnBack = () => {
      if (productFormOpen) { setProductFormOpen(false); setEditingProduct(null); return; }
      if (authOpen) { setAuthOpen(false); return; }
      if (checkoutOpen) { closeCheckout(); return; }
      if (cartOpen) { closeCartDrawer(); return; }
      if (mobileNav) { closeMobileMenu(); return; }
    };
    window.addEventListener("popstate", closeOverlayOnBack);
    return () => window.removeEventListener("popstate", closeOverlayOnBack);
  }, [productFormOpen, authOpen, checkoutOpen, cartOpen, mobileNav]);

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname.startsWith("/product/")) {
        const slug = decodeURIComponent(window.location.pathname.split("/").filter(Boolean).at(-1) || "");
        const found = products.find(p => p.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") === slug);
        if (found) { setProductOpen(found); setGalleryIndex(0); }
      } else { setProductOpen(null); setZoomed(false); }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [products]);

  // Only categories with at least one public product are shown to shoppers.
  const availableCategories = useMemo(
    () => CATEGORIES.filter(item => products.some(product => product.is_active && product.category === item.name)),
    [products]
  );

  const filteredProducts = useMemo(() => [...products].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).filter(p =>
    (category === "All" || p.category === category) &&
    (p.name.toLowerCase().includes(search.toLowerCase()) || p.description.toLowerCase().includes(search.toLowerCase()))
  ), [products, category, search]);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const isAdmin = profile?.role === "admin";

  // Listen for newly created orders while an administrator is signed in.
  useEffect(() => {
    if (!supabase || !isAdmin) return;
    const channel = supabase.channel("rhythm-admin-new-orders")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, async (payload) => {
        const orderId = String((payload.new as { id?: string }).id || "");
        if (!orderId) return;
        const { data } = await supabase.from("orders").select("*, order_items(*)").eq("id", orderId).maybeSingle();
        if (data) {
          const newOrder = data as Order;
          setOrders(previous => previous.some(order => order.id === newOrder.id) ? previous : [newOrder, ...previous]);
          const message = `New order from ${newOrder.customer_name} · ${money(Number(newOrder.total_amount))}`;
          showNotice(message);
          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
            const notification = new Notification("RHYTHM · New order received", {
              body: `${newOrder.customer_name} placed an order for ${money(Number(newOrder.total_amount))}.`,
              tag: `rhythm-order-${newOrder.id}`,
              icon: "/favicon.ico",
            });
            notification.onclick = () => { window.focus(); setScreen("admin"); setAdminTab("orders"); window.history.pushState({}, "", "/admin"); notification.close(); };
          }
        } else {
          showNotice("A new order has been received. Refresh your Orders tab to view it.");
          void refresh();
        }
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [supabase, isAdmin, showNotice, refresh]);

  async function enableAdminNotifications() {
    if (!("Notification" in window)) { showNotice("This browser does not support desktop notifications."); return; }
    const permission = await Notification.requestPermission();
    showNotice(permission === "granted" ? "Order notifications enabled on this device." : "Notifications are blocked. Allow them in your browser site settings.");
  }
  const adminFilteredOrders = orderStatusFilter === "All" ? orders : orders.filter(order => order.status === orderStatusFilter);
  const deliveredRevenue = orders.filter(order => order.status === "Delivered").reduce((sum, order) => sum + Number(order.total_amount), 0);

  function openProduct(product: Product) {
    setProductLoading(true); window.setTimeout(() => setProductLoading(false), 850);
    setZoomed(false); setProductOpen(product);
    setGalleryIndex(0); setSelectedQuantity(1);
    const slug = product.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    window.history.pushState({ rhythmProduct: true }, "", `/product/${slug}`);
    requestAnimationFrame(() => {
      const productPage = document.querySelector<HTMLElement>(".product-view-overlay");
      if (productPage) productPage.scrollTo({ top: 0, behavior: "smooth" });
      else window.scrollTo({ top: 0, behavior: "smooth" });
    });
    setSelectedSize("");
    setSelectedColor("");
    setSelectedCoverColor("");
    setCustomization("");
  }

  function closeProduct() { setProductOpen(null); setZoomed(false); if (window.location.pathname.startsWith("/product/")) window.history.back(); }

  function closeMobileMenu() {
    if (!mobileNav || mobileNavClosing) return;
    setMobileNavClosing(true);
    window.setTimeout(() => { setMobileNav(false); setMobileNavClosing(false); }, 260);
  }

  function closeCartDrawer() {
    if (!cartOpen || cartClosing) return;
    setCartClosing(true);
    window.setTimeout(() => { setCartOpen(false); setCartClosing(false); }, 260);
  }

  async function shareProduct(product: Product) {
    const slug = product.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const url = `${window.location.origin}/product/${slug}`;
    try {
      if (navigator.share) await navigator.share({ title: product.name, text: `Have a look at ${product.name}`, url });
      else { await navigator.clipboard.writeText(url); showNotice("Product link copied."); }
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") showNotice("Unable to share this product.");
    }
  }

  function closeCheckout() {
    setCheckoutOpen(false);
    setCheckoutError("");
    // A closed checkout must not remain the active URL, otherwise a refresh
    // reopens the checkout modal. Return to the shop route cleanly.
    if (window.location.pathname === "/checkout") {
      window.history.replaceState({}, "", "/products");
      setScreen("shop");
      setCategory("All");
    }
  }

  function addToCart(product: Product) {
    const missing = product.category === "Mobile Covers"
      ? { company: !selectedSize, model: !selectedColor, coverColor: !!product.colors?.some(v => v.startsWith("Color:")) && !selectedCoverColor, size: false, color: false }
      : { size: !!product.sizes?.length && !selectedSize, color: !!product.colors?.length && !selectedColor, company: false, model: false, coverColor: false };
    setVariantErrors(missing);
    if (Object.values(missing).some(Boolean)) {
      showNotice("Please select the required options highlighted in red.");
      return;
    }
    if (product.stock < 1) { showNotice("This product is currently out of stock."); return; }
    setCart(previous => {
      const variantColor = product.category === "Mobile Covers" ? `${selectedColor}${selectedCoverColor ? `|${selectedCoverColor}` : ""}` : selectedColor;
      const key = `${product.id}|${selectedSize}|${variantColor}|${customization.trim()}`;
      const found = previous.findIndex(item => `${item.product.id}|${item.size}|${item.color}|${item.customization}` === key);
      if (found < 0) return [...previous, { product, quantity: selectedQuantity, size: selectedSize, color: variantColor, customization: customization.trim() }];
      return previous.map((item, index) => index === found ? { ...item, quantity: Math.min(item.quantity + selectedQuantity, product.stock) } : item);
    });
    // Buy Now adds the selected variant and opens the same Your bag drawer
    // shown by the header bag icon. Checkout is started from that drawer.
    setProductOpen(null); setZoomed(false);
    setCheckoutOpen(false);
    setCartClosing(false);
    setCartOpen(true);
    showNotice("Added to your bag.");
  }

  function addToBag(product: Product) {
    const missing = product.category === "Mobile Covers"
      ? { company: !selectedSize, model: !selectedColor, coverColor: !!product.colors?.some(v => v.startsWith("Color:")) && !selectedCoverColor, size: false, color: false }
      : { size: !!product.sizes?.length && !selectedSize, color: !!product.colors?.length && !selectedColor, company: false, model: false, coverColor: false };
    setVariantErrors(missing);
    if (Object.values(missing).some(Boolean)) {
      showNotice("Please select the required options highlighted in red.");
      return;
    }
    if (product.stock < 1) { showNotice("This product is currently out of stock."); return; }
    setCart(previous => {
      const variantColor = product.category === "Mobile Covers" ? `${selectedColor}${selectedCoverColor ? `|${selectedCoverColor}` : ""}` : selectedColor;
      const key = `${product.id}|${selectedSize}|${variantColor}|${customization.trim()}`;
      const found = previous.findIndex(item => `${item.product.id}|${item.size}|${item.color}|${item.customization}` === key);
      if (found < 0) return [...previous, { product, quantity: selectedQuantity, size: selectedSize, color: variantColor, customization: customization.trim() }];
      return previous.map((item, index) => index === found ? { ...item, quantity: Math.min(item.quantity + selectedQuantity, product.stock) } : item);
    });
    showNotice("Added to your bag.");
  }

  function changeCartQty(index: number, delta: number) {
    setCart(previous => previous.map((item, i) => i === index ? { ...item, quantity: Math.max(1, Math.min(item.quantity + delta, item.product.stock)) } : item));
  }

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setAuthError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const fullName = String(form.get("full_name") || "").trim();
    if (authMode === "recovery") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` });
      setBusy(false);
      if (error) { setAuthError(error.message); return; }
      setAuthError("Password reset link sent. Please check your email.");
      return;
    }
    const result = authMode === "signup"
      ? await supabase.auth.signUp({ email, password, options: { data: { full_name: fullName } } })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) { setAuthError(result.error.message); return; }
    if (authMode === "signup" && !result.data.session) {
      setAuthError("Account created. Please check your email to confirm your account, then sign in.");
      return;
    }
    setAuthOpen(false); showNotice(authMode === "signup" ? "Welcome! Your account is ready." : "Signed in successfully.");
    await refresh(result.data.user);
  }

  async function signInWithGoogle() {
    if (!supabase) return;
    setBusy(true); setAuthError("");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    setBusy(false);
    if (error) setAuthError(error.message);
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setLogoutConfirmOpen(false);
    setScreen("shop"); setProfile(null); setUser(null); setOrders([]);
    showNotice("You have been signed out.");
  }

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !user) { setCheckoutError("Please sign in before placing your order."); return; }
    if (cart.length === 0) return;
    setBusy(true); setCheckoutError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      p_customer_name: String(form.get("customer_name") || "").trim(),
      p_phone: String(form.get("phone") || "").trim(),
      p_address: String(form.get("address") || "").trim(),
      p_city: String(form.get("city") || "").trim(),
      p_state: String(form.get("state") || "").trim(),
      p_pincode: String(form.get("pincode") || "").trim(),
      p_notes: String(form.get("notes") || "").trim(),
      p_items: cart.map(item => ({ product_id: item.product.id, quantity: item.quantity, size: item.product.category === "Mobile Covers" && item.size ? `Company: ${item.size}` : item.size, color: item.product.category === "Mobile Covers" && item.color ? `Model: ${item.color}` : item.color, customization: item.customization })),
    };
    const { data, error } = await supabase.rpc("place_order", payload);
    setBusy(false);
    if (error) { setCheckoutError(error.message.includes("stock") ? "One of your items no longer has enough stock. Please update your bag." : error.message); return; }
    setCart([]); setCheckoutOpen(false); setCartOpen(false); setScreen("orders"); window.history.pushState({}, "", "/orders");
    await refresh(user);
    showNotice(`Order placed. Your order reference is ${String(data).slice(0, 8).toUpperCase()}.`);
  }

  async function updateOrderStatus(orderId: string, status: OrderStatus) {
    if (!supabase || !isAdmin) return;
    const { error } = await supabase.from("orders").update({ status }).eq("id", orderId);
    if (error) { showNotice(error.message); return; }
    setOrders(prev => prev.map(order => order.id === orderId ? { ...order, status } : order));
    showNotice("Order status updated.");
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !isAdmin) return;
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const files = form.getAll("images").filter((value): value is File => value instanceof File && value.size > 0);
    const imageUrls = [...adminImageUrls];
    for (const file of files) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const path = `${Date.now()}-${Math.random().toString(36).slice(2)}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("product-images").upload(path, file, { upsert: false });
      if (uploadError) { setBusy(false); showNotice(`Image upload failed: ${uploadError.message}`); return; }
      imageUrls.push(supabase.storage.from("product-images").getPublicUrl(path).data.publicUrl);
    }
    const imageUrl = imageUrls[0] || null;
    const record = {
      name: String(form.get("name") || "").trim(),
      description: String(form.get("description") || "").trim(),
      category: String(form.get("category")) as Category,
      price: Number(form.get("price")),
      compare_at_price: Number(form.get("compare_at_price")) || null,
      stock: Number(form.get("stock")),
      sizes: String(form.get("sizes") || "").split(",").map(v => v.trim()).filter(Boolean),
      colors: (String(form.get("colors") || "").split(String(form.get("category")) === "Mobile Covers" ? ";" : ",")).map(v => v.trim()).filter(Boolean),
      customizable: form.get("customizable") === "on",
      image_url: imageUrl,
      images: imageUrls,
      is_active: form.get("is_private") !== "on",
      sort_order: editingProduct?.sort_order ?? (allAdminProducts.reduce((max, p) => Math.max(max, p.sort_order ?? 0), -1) + 1),
    };
    const result = editingProduct
      ? await supabase.from("products").update(record).eq("id", editingProduct.id)
      : await supabase.from("products").insert(record);
    setBusy(false);
    if (result.error) { showNotice(result.error.message); return; }
    setProductFormOpen(false); setEditingProduct(null);
    await loadProducts(); showNotice("Product saved.");
  }

  async function moveProduct(productId: string, direction: -1 | 1) {
    if (!supabase || !isAdmin) return;
    const ordered = [...allAdminProducts].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    const index = ordered.findIndex(product => product.id === productId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    const normalized = ordered.map((product, position) => ({ ...product, sort_order: position }));
    setAllAdminProducts(normalized);
    setProducts(normalized.filter(product => product.is_active));
    const results = await Promise.all(normalized.map(product => supabase.from("products").update({ sort_order: product.sort_order }).eq("id", product.id)));
    const failed = results.find(result => result.error);
    if (failed?.error) { showNotice(`Could not save product order: ${failed.error.message}`); await loadProducts(); return; }
    showNotice("Homepage product order updated.");
  }

  async function deleteProduct(productId: string) {
    if (!supabase || !isAdmin || !window.confirm("Delete this product? Existing orders will remain in your order history.")) return;
    const { error } = await supabase.from("products").delete().eq("id", productId);
    if (error) { showNotice(error.message); return; }
    await loadProducts(); showNotice("Product deleted.");
  }

  if (loading) return <div className="loading-screen"><div className="brand-mark">R</div><span>Getting the good stuff ready…</span></div>;

  return (
    <main className="site-shell">
      {productLoading && <div className="color-progress"><span/></div>}
      <div className="announcement"><span>{STORE.announcement}</span><span className="announcement-right">A little something for everyone <ArrowUpRight size={13} /></span></div>
      <header className="site-header">
        <button className="mobile-menu icon-button" aria-label="Open menu" onClick={() => { if (mobileNav) closeMobileMenu(); else { setMobileNavClosing(false); setMobileNav(true); } }}><Menu /></button>
        <button className="brand" onClick={() => { setScreen("shop"); setCategory("All"); window.history.pushState({}, "", "/"); window.scrollTo({ top: 0, behavior: "smooth" }); }} aria-label="Go to home"><span className="brand-symbol">R</span><span>{STORE.name}<small>GOODS FOR GOOD MOODS</small></span></button>
        <nav className={`main-nav ${mobileNav ? "nav-open" : ""}`}>
          <button className={category === "All" && screen === "shop" ? "nav-active" : ""} onClick={() => { setScreen("shop"); setCategory("All"); window.history.pushState({}, "", "/products"); closeMobileMenu(); }}>Shop all</button>
          {availableCategories.map(item => <button key={item.name} className={category === item.name && screen === "shop" ? "nav-active" : ""} onClick={() => { setScreen("shop"); setCategory(item.name); window.history.pushState({}, "", `/category/${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`); closeMobileMenu(); window.setTimeout(() => document.getElementById("shop-grid")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }}>{item.name}</button>)}
        </nav>
        <div className="header-actions">
          <button className="icon-button search-trigger" aria-label="Focus search" onClick={() => document.getElementById("product-search")?.focus()}><Search /></button>
          {user ? <button className="account-trigger" onClick={() => { setProductOpen(null); setScreen("orders"); window.history.pushState({}, "", "/orders"); window.scrollTo({ top: 0, behavior: "smooth" }); }}><UserRound size={17} /><span>My orders / Account</span></button> : <button className="account-trigger" onClick={() => { setAuthMode("login"); setAuthOpen(true); }}><LogIn size={17} /><span>Sign in</span></button>}{isAdmin && <button className="account-trigger admin-header-trigger" onClick={() => { setProductOpen(null); setScreen("admin"); window.history.pushState({}, "", "/admin"); window.scrollTo({ top: 0, behavior: "smooth" }); }}><LayoutDashboard size={17}/><span>Admin dashboard</span></button>}
          <button className="bag-trigger" onClick={() => { setCartClosing(false); setCartOpen(true); }} aria-label={`Shopping bag, ${cartCount} items`}><ShoppingBag key={`bag-icon-${cartCount}`} className="bag-icon-pop" size={19} /><span>Bag</span><b key={cartCount} className="bag-count-badge">{cartCount}</b></button>
        </div>
      </header>

      {mobileNav && <div className={`drawer-backdrop ${mobileNavClosing ? "drawer-closing" : ""}`} onClick={closeMobileMenu}><aside className="side-drawer" onClick={e => e.stopPropagation()}><div className="drawer-head"><div className="drawer-brand"><span className="brand-symbol">R</span><strong>RHYTHM</strong></div><button className="icon-button" onClick={closeMobileMenu} aria-label="Close menu"><X/></button></div><button className="drawer-link" onClick={() => { setProductOpen(null); setScreen("shop"); setCategory("All"); closeMobileMenu(); window.history.pushState({}, "", "/products"); }}>Shop all</button>{availableCategories.map(c => <button className="drawer-link" key={c.name} onClick={() => { setProductOpen(null); setScreen("shop"); setCategory(c.name); closeMobileMenu(); window.history.pushState({}, "", `/category/${c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`); window.setTimeout(() => document.getElementById("shop-grid")?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }}>{c.name}</button>)}<div className="drawer-divider"/>{user ? <><button className="drawer-link" onClick={() => { setProductOpen(null); setScreen("orders"); window.history.pushState({}, "", "/orders"); closeMobileMenu(); window.scrollTo({ top: 0, behavior: "smooth" }); }}><PackageCheck size={18}/> My orders / Account</button>{isAdmin && <button className="drawer-link" onClick={() => { setProductOpen(null); setScreen("admin"); window.history.pushState({}, "", "/admin"); closeMobileMenu(); window.scrollTo({ top: 0, behavior: "smooth" }); }}><LayoutDashboard size={18}/> Admin dashboard</button>}<button className="drawer-auth danger" onClick={() => { closeMobileMenu(); setLogoutConfirmOpen(true); }}><LogOut size={17}/> Log out</button></> : <><button className="drawer-auth" onClick={() => { setAuthMode("login"); setAuthOpen(true); closeMobileMenu(); }}><LogIn size={17}/> Login</button><button className="drawer-auth secondary" onClick={() => { setAuthMode("signup"); setAuthOpen(true); closeMobileMenu(); }}>Create account</button></>}</aside></div>}

      {!supabase && <div className="setup-banner"><ShieldCheck size={18}/><div><strong>Connect your store database to go live.</strong><span>Add your Supabase URL and publishable key using the setup guide included with this project.</span></div></div>}

      {screen === "shop" && <>
        <section className="hero-section">
          <div className="hero-copy"><span className="eyebrow"><span className="eyebrow-dot"/> THE EVERYDAY UNORDINARY</span><h1>Good things.<br/><em>Great energy.</em></h1><p>Wear it, carry it, gift it. Discover thoughtful finds made to add a little more you to every day.</p><div className="hero-ctas"><button className="button-dark" onClick={() => { setCategory("All"); document.getElementById("shop-grid")?.scrollIntoView({ behavior: "smooth" }); }}>Explore the collection <ArrowUpRight size={16}/></button><span className="hero-note">Thoughtfully picked. Ready to be yours.</span></div><div className="hero-count"><strong>03</strong><span>WAYS TO<br/>MAKE IT YOURS</span></div></div>
          <div className="hero-art"><div className="hero-circle circle-one"/><div className="hero-circle circle-two"/><div className="hero-sticker">MADE<br/>FOR<br/><i>YOU</i><Sparkles size={20}/></div><div className="hero-product hero-shirt"><img src={products.find(product => product.category === "T-Shirts")?.image_url || "/demo/tee.svg"} alt="Featured T-shirt"/></div><div className="hero-product hero-cover"><img src={products.find(product => product.category === "Mobile Covers")?.image_url || "/demo/cover.svg"} alt="Featured mobile cover"/></div><div className="hero-product hero-gift"><img src={products.find(product => product.category === "Customize Gifts")?.image_url || "/demo/gift.svg"} alt="Featured custom gift"/></div><span className="hero-art-caption">A LITTLE DIFFERENT. A LOT MORE YOU.</span></div>
        </section>

        {availableCategories.length > 0 && <section className="category-section section-wrap"><div className="section-heading"><div><span className="eyebrow">FIND YOUR KIND OF THING</span><h2>Shop by <em>category.</em></h2></div><span className="section-side-note">Three little worlds.<br/>One happy place to shop.</span></div><div className="category-grid">{availableCategories.map((item, index) => <button className={`category-card category-${index + 1}`} key={item.name} onClick={() => { setCategory(item.name); window.history.pushState({}, "", `/category/${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`); document.getElementById("shop-grid")?.scrollIntoView({ behavior: "smooth" }); }}><span className="category-number">{item.no}</span><img src={products.find(product => product.category === item.name)?.image_url || item.image} alt={`${item.name} collection`}/><span className="category-card-bottom"><span><strong>{item.name}</strong><small>{item.sub}</small></span><span className="round-arrow"><ArrowUpRight size={18}/></span></span></button>)}</div></section>}

        <section className="products-section section-wrap" id="shop-grid"><div className="section-heading product-heading"><div><span className="eyebrow">THE GOOD STUFF</span><h2>{category === "All" ? <>Fresh picks for <em>you.</em></> : <>{category}<em>.</em></>}</h2></div><div className="product-tools"><label className="search-box"><Search size={16}/><input id="product-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find your favourite…"/></label><span className="product-count">{filteredProducts.length} ITEMS</span></div></div>
          <div className="filter-row"><button className={category === "All" ? "filter-chip active" : "filter-chip"} onClick={() => { setCategory("All"); window.history.pushState({}, "", "/products"); }}>All products</button>{availableCategories.map(item => <button key={item.name} className={category === item.name ? "filter-chip active" : "filter-chip"} onClick={() => { setCategory(item.name); window.history.pushState({}, "", `/category/${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`); }}>{item.name}</button>)}</div>
          {filteredProducts.length ? <div className="product-grid" key={category}>{filteredProducts.map(product => <article className="product-card" key={product.id}><button className="product-image" onClick={() => openProduct(product)}><img src={product.image_url || (product.category === "T-Shirts" ? "/demo/tee.svg" : product.category === "Mobile Covers" ? "/demo/cover.svg" : "/demo/gift.svg")} alt={product.name}/>{product.compare_at_price && product.compare_at_price > product.price ? <span className="sale-pill">SALE</span> : null}</button><div className="product-info"><div><span className="product-category">{product.category}</span><h3>{product.name}</h3><p>{product.description}</p></div><div className="product-price"><strong>{money(product.price)}</strong>{product.compare_at_price && product.compare_at_price > product.price ? <><del>{money(product.compare_at_price)}</del><span className="discount-percent"><ArrowDown size={12}/>{Math.round((1 - product.price / product.compare_at_price) * 100)}% OFF</span></> : null}</div></div></article>)}</div> : <div className="empty-products"><div className="empty-icon"><ShoppingBag/></div><h3>Something lovely is on its way.</h3><p>{search ? "No products match your search. Try another name." : "The collection is being prepared. Check back soon."}</p>{isAdmin && <button className="button-dark" onClick={() => { setScreen("admin"); setAdminTab("products"); }}>Add your first product <Plus size={16}/></button>}</div>}
        </section>

        <section className="promise-strip"><div><Truck/><span><strong>Doorstep delivery</strong><small>Across serviceable locations</small></span></div><div><ShieldCheck/><span><strong>Safe & secure</strong><small>Your details stay protected</small></span></div><div><Gift/><span><strong>Made more personal</strong><small>Custom touches, just for you</small></span></div><div><Heart/><span><strong>Picked with care</strong><small>Good things, always</small></span></div></section>
        <section className="bottom-cta"><span className="eyebrow">A GOOD FIND IS A GOOD FEELING</span><h2>Make room for<br/><em>something you love.</em></h2><button className="button-light" onClick={() => { setCategory("All"); document.getElementById("shop-grid")?.scrollIntoView({ behavior: "smooth" }); }}>Shop the collection <ArrowUpRight size={16}/></button><div className="bottom-sparkle sparkle-a">✳</div><div className="bottom-sparkle sparkle-b">✳</div></section>
      </>}

      {screen === "orders" && <section className="account-page section-wrap"><div className="account-top"><div><span className="eyebrow">YOUR LITTLE CORNER</span><h1>Hey{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : " there"}. <em>Welcome back.</em></h1><p>Keep an eye on your orders and all the good things coming your way.</p></div><button className="text-button" onClick={() => setLogoutConfirmOpen(true)}><LogOut size={16}/> Sign out</button></div><div className="account-content"><aside className="account-sidebar"><div className="profile-card"><div className="profile-avatar"><UserRound/></div><strong>{profile?.full_name || "Shopper"}</strong><span>{user?.email}</span><small>{isAdmin ? "STORE ADMIN" : "CUSTOMER ACCOUNT"}</small></div>{isAdmin && <button className="sidebar-link" onClick={() => { setProductOpen(null); setScreen("admin"); window.history.pushState({}, "", "/admin"); window.scrollTo({ top: 0, behavior: "smooth" }); }}><SlidersHorizontal size={16}/> Store dashboard <ArrowRight size={15}/></button>}<button className="sidebar-link active"><PackageCheck size={16}/> My orders <ArrowRight size={15}/></button></aside><div className="order-list-area"><div className="list-title"><h2>Your orders</h2><span>{orders.length} {orders.length === 1 ? "ORDER" : "ORDERS"}</span></div>{orders.length ? orders.map(order => <OrderCard key={order.id} order={order} admin={false} products={allAdminProducts} onProductClick={openProduct}/>) : <div className="empty-state"><PackageOpen size={32}/><h3>No orders just yet.</h3><p>Your next favourite thing is waiting to be found.</p><button className="button-dark" onClick={() => setScreen("shop")}>Start shopping <ArrowUpRight size={16}/></button></div>}</div></div></section>}

      {screen === "admin" && isAdmin && <section className="admin-page section-wrap"><div className="admin-heading"><div><span className="eyebrow">THE CONTROL ROOM</span><h1>Store <em>dashboard.</em></h1><p>Everything in one place. Keep your shop running smoothly.</p></div><div className="admin-heading-actions"><button className="text-button admin-notification-button" onClick={() => void enableAdminNotifications()}><span aria-hidden="true">🔔</span> {typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted" ? "Notifications enabled" : "Enable order alerts"}</button><button className="text-button" onClick={() => { setScreen("shop"); window.history.pushState({}, "", "/"); }}><ArrowLeft size={16}/> Back to store</button></div></div><div className="admin-stats"><div><span>TOTAL ORDERS</span><strong>{orders.length}</strong><small>All customer orders</small></div><div><span>TO BE PROCESSED</span><strong>{orders.filter(o => !["Delivered", "Cancelled"].includes(o.status)).length}</strong><small>Need your attention</small></div><div><span>DELIVERED</span><strong>{orders.filter(o => o.status === "Delivered").length}</strong><small>Successfully completed</small></div><div><span>SUCCESS REVENUE</span><strong>{money(deliveredRevenue)}</strong><small>Delivered orders only</small></div></div><div className="admin-tabs"><button className={adminTab === "orders" ? "active" : ""} onClick={() => setAdminTab("orders")}>Orders <span>{orders.length}</span></button><button className={adminTab === "products" ? "active" : ""} onClick={() => setAdminTab("products")}>Products <span>{allAdminProducts.length}</span></button></div>{adminTab === "orders" ? <div className="admin-orders"><div className="admin-order-filter"><label htmlFor="order-status-filter">Filter orders by status</label><select id="order-status-filter" value={orderStatusFilter} onChange={e => setOrderStatusFilter(e.target.value as OrderStatus | "All")}><option value="All">All statuses</option>{STATUSES.map(status => <option key={status} value={status}>{status}</option>)}</select><span>{adminFilteredOrders.length} order(s)</span></div>{adminFilteredOrders.length ? adminFilteredOrders.map(order => <OrderCard key={order.id} order={order} admin onStatusChange={updateOrderStatus} products={allAdminProducts} onProductClick={openProduct}/>) : <div className="empty-state"><PackageOpen/><h3>No orders received yet.</h3><p>New customer orders will appear here.</p></div>}</div> : <div className="admin-products"><div className="admin-product-toolbar"><div><h2>Product catalogue</h2><p>Add products and keep your collection up to date.</p></div><button className="button-dark" onClick={() => { setEditingProduct(null); setAdminProductCategory("T-Shirts"); setAdminImageUrls([]); setProductFormOpen(true); }}><Plus size={16}/> Add product</button></div>{allAdminProducts.length ? <div className="admin-product-list">{[...allAdminProducts].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).map((product, index, ordered) => <div className="admin-product-row" key={product.id}><img src={product.image_url || (product.category === "T-Shirts" ? "/demo/tee.svg" : product.category === "Mobile Covers" ? "/demo/cover.svg" : "/demo/gift.svg")} alt=""/><div className="admin-product-name"><strong>{product.name}</strong><small>{product.category} · Stock: {product.stock} · Home position: {index + 1}</small></div><strong>{money(product.price)}</strong><span className={product.is_active ? "status-active" : "status-inactive"}>{product.is_active ? "Live" : "Hidden"}</span><div className="product-order-controls"><button className="small-outline" title="Move up on homepage" aria-label={`Move ${product.name} up`} disabled={index === 0} onClick={() => void moveProduct(product.id, -1)}><ArrowUp size={15}/></button><button className="small-outline" title="Move down on homepage" aria-label={`Move ${product.name} down`} disabled={index === ordered.length - 1} onClick={() => void moveProduct(product.id, 1)}><ArrowDown size={15}/></button></div><button className="small-outline" onClick={() => { setEditingProduct(product); setAdminProductCategory(product.category); setAdminImageUrls(product.images?.length ? [...product.images] : (product.image_url ? [product.image_url] : [])); setProductFormOpen(true); }}>Edit</button><button className="small-danger" onClick={() => void deleteProduct(product.id)}>Delete</button></div>)}</div> : <div className="empty-state"><ShoppingBag/><h3>Your catalogue starts here.</h3><p>Add your first T-shirt, mobile cover or custom gift.</p></div>}</div>}</section>}

      <footer className="site-footer"><div className="footer-top"><div className="footer-brand"><span className="brand-symbol">R</span><div><strong>{STORE.name}</strong><small>{STORE.tagline}</small></div></div><p>Little finds. Big smiles. Thoughtful things for everyday life.</p><div className="footer-links"><button onClick={() => { setScreen("shop"); setCategory("All"); }}>Shop</button><button onClick={() => { setAuthMode("login"); setAuthOpen(true); }}>My account</button><a href={`mailto:${STORE.supportEmail}`}>Contact us</a><a href="#return-policy">Return Policy</a>{STORE.supportPhone && <a href={`tel:${STORE.supportPhone}`}>Call us</a>}{STORE.whatsappNumber && <a href={`https://wa.me/${STORE.whatsappNumber}`} target="_blank" rel="noreferrer">WhatsApp</a>}</div></div><div className="footer-policy" id="return-policy"><strong>Return Policy</strong><p>For return or exchange requests, please contact our support team with your order number and details. Requests are reviewed by our team based on the product and order condition.</p><a href={`mailto:${STORE.supportEmail}?subject=${encodeURIComponent("Return or exchange request")}`}>Contact support about a return</a></div><div className="footer-bottom"><span>© {new Date().getFullYear()} {STORE.name}. All rights reserved.</span><span>MADE FOR THE LITTLE MOMENTS <Sparkles size={13}/></span></div></footer>

      {cartOpen && <div className={`overlay cart-overlay ${cartClosing ? "drawer-closing" : ""}`} onMouseDown={e => { if (e.target === e.currentTarget) closeCartDrawer(); }}><aside className="drawer"><div className="drawer-head"><div><span className="eyebrow">YOUR PICKS</span><h2>Your bag <em>({cartCount})</em></h2></div><button className="icon-button" onClick={closeCartDrawer} aria-label="Close bag"><X/></button></div>{cart.length ? <><div className="cart-items">{cart.map((item, index) => <div className="cart-item" key={`${item.product.id}-${index}`}><button type="button" className="cart-product-link" onClick={() => { closeCartDrawer(); openProduct(item.product); }} aria-label={`View ${item.product.name}`}><img src={item.product.image_url || (item.product.category === "T-Shirts" ? "/demo/tee.svg" : item.product.category === "Mobile Covers" ? "/demo/cover.svg" : "/demo/gift.svg")} alt=""/></button><div className="cart-item-main"><strong><button type="button" className="cart-title-link" onClick={() => { closeCartDrawer(); openProduct(item.product); }}>{item.product.name}</button></strong><small>{(item.product.category === "Mobile Covers" ? [item.size ? `Company: ${item.size}` : "", item.color ? `Model: ${item.color}` : "", item.customization] : [item.size, item.color, item.customization]).filter(Boolean).join(" · ") || item.product.category}</small><div className="qty-control"><button onClick={() => changeCartQty(index, -1)} aria-label="Decrease quantity"><Minus size={13}/></button><span>{item.quantity}</span><button onClick={() => changeCartQty(index, 1)} aria-label="Increase quantity"><Plus size={13}/></button></div></div><div className="cart-item-price"><strong>{money(item.product.price * item.quantity)}</strong><small>{money(item.product.price)} × {item.quantity}</small></div><button className="remove-item" onClick={() => setCart(prev => prev.filter((_, i) => i !== index))} aria-label="Remove item"><X size={14}/></button></div>)}</div><div className="drawer-bottom"><div className="subtotal"><span>Subtotal</span><strong>{money(cartTotal)}</strong></div><small>Delivery charges, if any, will be confirmed with your order.</small><button className="button-dark full-button" onClick={() => { closeCartDrawer(); if (!user) { setAuthMode("login"); setAuthOpen(true); setCheckoutError("Sign in to continue to checkout."); } else setCheckoutOpen(true); }}>Continue to checkout <ArrowRight size={16}/></button></div></> : <div className="empty-state cart-empty"><ShoppingBag size={34}/><h3>Your bag is taking a little break.</h3><p>Find something you love and it will show up here.</p><button className="button-dark" onClick={() => { closeCartDrawer(); setScreen("shop"); }}>Explore products <ArrowUpRight size={16}/></button></div>}</aside></div>}

      {productOpen && <div className="overlay modal-overlay product-view-overlay"><div className="product-modal"><div className="product-view-header"><button className="product-menu-button" onClick={() => { setMobileNavClosing(false); setMobileNav(true); }} aria-label="Open menu"><Menu/></button><button className="brand" onClick={() => { setProductOpen(null); setZoomed(false); setScreen("shop"); setCategory("All"); window.history.pushState({}, "", "/"); window.scrollTo({ top: 0, behavior: "smooth" }); }}><span className="brand-symbol">R</span><span>RHYTHM<small>GOODS FOR GOOD MOODS</small></span></button><button className="product-bag-button" onClick={() => { setCartClosing(false); setCartOpen(true); }}><ShoppingBag key={`product-bag-icon-${cartCount}`} className="bag-icon-pop" size={19}/><b>{cartCount}</b></button></div><div className={`modal-product-image ${zoomed ? "is-zoomed" : ""}`} onDoubleClick={() => setZoomed(v => !v)} onTouchStart={e => (window as Window & { __tfTouchX?: number }).__tfTouchX = e.touches[0].clientX} onTouchEnd={e => { const start = (window as Window & { __tfTouchX?: number }).__tfTouchX || 0; const delta = e.changedTouches[0].clientX - start; if (Math.abs(delta) > 45 && (productOpen.images?.length || 0) > 1) changeGallery(delta < 0 ? 1 : -1); }}><img key={`${productOpen.id}-${galleryIndex}`} className={`gallery-slide-image slide-from-${galleryDirection}`} src={(productOpen.images?.length ? productOpen.images : [productOpen.image_url || (productOpen.category === "T-Shirts" ? "/demo/tee.svg" : productOpen.category === "Mobile Covers" ? "/demo/cover.svg" : "/demo/gift.svg")])[galleryIndex] || productOpen.image_url || "/demo/tee.svg"} alt={`${productOpen.name} image ${galleryIndex + 1}`}/>{(productOpen.images?.length || 0) > 1 && <><button type="button" className="gallery-arrow gallery-prev" onClick={() => changeGallery(-1)} aria-label="Previous image"><ArrowLeft/></button><button type="button" className="gallery-arrow gallery-next" onClick={() => changeGallery(1)} aria-label="Next image"><ArrowRight/></button><div className="gallery-dots">{productOpen.images?.map((url, i) => <button key={url + i} className={galleryIndex === i ? "active" : ""} onClick={() => { setGalleryDirection(i > galleryIndex ? "next" : "previous"); setGalleryIndex(i); }} aria-label={`Show image ${i + 1}`}/>)}</div></>}</div><div className="modal-product-copy"><div className="product-detail-topline"><span className="eyebrow">{productOpen.category}</span><div className="product-page-actions">{isAdmin && <button type="button" className="product-share-button" onClick={() => { setEditingProduct(productOpen); setAdminProductCategory(productOpen.category); setAdminImageUrls(productOpen.images?.length ? [...productOpen.images] : (productOpen.image_url ? [productOpen.image_url] : [])); setProductFormOpen(true); }}><SlidersHorizontal size={15}/> Edit</button>}<button type="button" className="product-share-button" onClick={() => void shareProduct(productOpen)}><Share2 size={16}/> Share</button></div></div><h2>{productOpen.name}</h2><div className="modal-price">{money(productOpen.price)} {productOpen.compare_at_price && productOpen.compare_at_price > productOpen.price ? <><del>{money(productOpen.compare_at_price)}</del><span className="discount-percent"><ArrowDown size={14}/>{Math.round((1 - productOpen.price / productOpen.compare_at_price) * 100)}% OFF</span></> : null}</div><p>{productOpen.description}</p>{productOpen.category === "Mobile Covers" ? <><label className={`field-label ${variantErrors.company ? "variant-error" : ""}`}>Select mobile company<select className="variant-select" value={selectedSize} onChange={e => { setSelectedSize(e.target.value); setSelectedColor(""); setSelectedCoverColor(""); setVariantErrors(v => ({ ...v, company: false, model: false, coverColor: false })); }} required><option value="">Choose company</option>{productOpen.sizes?.map(company => <option key={company} value={company}>{company}</option>)}</select></label><label className={`field-label ${variantErrors.model ? "variant-error" : ""}`}>Select mobile model<select className="variant-select" value={selectedColor} onChange={e => { setSelectedColor(e.target.value); setVariantErrors(v => ({ ...v, model: false })); }} required disabled={!selectedSize}><option value="">Choose model</option>{productOpen.colors?.filter(v => v.startsWith("Color:") ? false : v.includes(":" ) ? v.split(":")[0] === selectedSize : productOpen.sizes?.length === 1 || selectedSize === productOpen.sizes?.[0]).map(v => { const model = v.includes(":") ? v.split(":").slice(1).join(":") : v; return <option key={v} value={model}>{model}</option>; })}</select></label>{productOpen.colors?.some(v => v.startsWith("Color:")) && <div className={`field-label ${variantErrors.coverColor ? "variant-error" : ""}`}>Choose cover colour<div className="choice-row">{productOpen.colors.filter(v => v.startsWith("Color:")).map(v => { const color = v.slice(6); return <button type="button" key={v} className={selectedCoverColor === color ? "choice selected" : "choice"} onClick={() => { setSelectedCoverColor(color); setVariantErrors(v => ({ ...v, coverColor: false })); }}>{color}</button>; })}</div></div>}</> : <>{productOpen.sizes?.length > 0 && <div className={`field-label ${variantErrors.size ? "variant-error" : ""}`}>Choose size<div className="choice-row">{productOpen.sizes.map(size => <button type="button" key={size} className={selectedSize === size ? "choice selected" : "choice"} onClick={() => { setSelectedSize(size); setVariantErrors(v => ({ ...v, size: false })); }}>{size}</button>)}</div></div>}{productOpen.colors?.length > 0 && <div className={`field-label ${variantErrors.color ? "variant-error" : ""}`}>Choose colour<div className="choice-row">{productOpen.colors.map(color => <button type="button" key={color} className={selectedColor === color ? "choice selected" : "choice"} onClick={() => { setSelectedColor(color); setVariantErrors(v => ({ ...v, color: false })); }}>{color}</button>)}</div></div>}</>}{productOpen.customizable && <label className="field-label">Personalization <textarea value={customization} onChange={e => setCustomization(e.target.value)} placeholder="Tell us the name, message or design you would like…" rows={3}/></label>}<div className="product-quantity-row"><span>Quantity</span><div className="product-quantity-control"><button type="button" onClick={() => setSelectedQuantity(q => Math.max(1, q - 1))} disabled={selectedQuantity <= 1} aria-label="Decrease quantity"><Minus size={16}/></button><strong>{selectedQuantity}</strong><button type="button" onClick={() => setSelectedQuantity(q => Math.min(Math.max(1, productOpen.stock), q + 1))} disabled={selectedQuantity >= productOpen.stock} aria-label="Increase quantity"><Plus size={16}/></button></div></div><div className="stock-note"><span className="stock-dot"/> {productOpen.stock} available</div><div className="product-purchase-actions"><button className="button-light purchase-add" onClick={() => addToBag(productOpen)}>Add to cart <ShoppingBag size={16}/></button><button className="button-dark purchase-buy" onClick={() => addToCart(productOpen)}>Buy Now · {money(productOpen.price * selectedQuantity)} <ArrowRight size={16}/></button></div><div className="modal-safe"><ShieldCheck size={15}/> Secure ordering · Cash on delivery</div></div></div>      {productOpen && <section className="related-products section-wrap"><div className="section-heading"><div><span className="eyebrow">KEEP EXPLORING</span><h2>You may also <em>like.</em></h2></div><span className="section-side-note">A few more good finds.</span></div><div className="related-grid">{products.filter(item => item.id !== productOpen.id && item.is_active).slice(0, 4).map(item => <article className="product-card" key={item.id}><button className="product-image" onClick={() => openProduct(item)}><img src={item.image_url || (item.category === "T-Shirts" ? "/demo/tee.svg" : item.category === "Mobile Covers" ? "/demo/cover.svg" : "/demo/gift.svg")} alt={item.name}/></button><div className="product-info"><div><span className="product-category">{item.category}</span><h3>{item.name}</h3></div><div className="product-price"><strong>{money(item.price)}</strong>{item.compare_at_price && item.compare_at_price > item.price ? <><del>{money(item.compare_at_price)}</del><span className="discount-percent"><ArrowDown size={12}/>{Math.round((1 - item.price / item.compare_at_price) * 100)}% OFF</span></> : null}</div></div><button className="add-button" onClick={() => openProduct(item)}>View product <ArrowUpRight size={15}/></button></article>)}</div></section>}<footer className="site-footer product-page-footer"><div className="footer-top"><div className="footer-brand"><span className="brand-symbol">R</span><div><strong>{STORE.name}</strong><small>{STORE.tagline}</small></div></div><p>Little finds. Big smiles. Thoughtful things for everyday life.</p><div className="footer-links"><a href={`mailto:${STORE.supportEmail}`}>Contact us</a><a href="#return-policy">Return Policy</a>{STORE.supportPhone && <a href={`tel:${STORE.supportPhone}`}>Call us</a>}{STORE.whatsappNumber && <a href={`https://wa.me/${STORE.whatsappNumber}`} target="_blank" rel="noreferrer">WhatsApp</a>}</div></div><div className="footer-policy" id="return-policy"><strong>Return Policy</strong><p>For return or exchange requests, please contact our support team with your order number and details. Requests are reviewed by our team based on the product and order condition.</p><a href={`mailto:${STORE.supportEmail}?subject=${encodeURIComponent("Return or exchange request")}`}>Contact support about a return</a></div><div className="footer-bottom"><span>© {new Date().getFullYear()} {STORE.name}. All rights reserved.</span><span>MADE FOR THE LITTLE MOMENTS <Sparkles size={13}/></span></div></footer></div>}


      {logoutConfirmOpen && <div className="overlay modal-overlay logout-confirm-overlay"><div className="confirm-modal"><div className="confirm-icon"><LogOut/></div><span className="eyebrow">ACCOUNT</span><h2>Log out?</h2><p>Are you sure you want to sign out of your RHYTHM account?</p><div className="confirm-actions"><button className="button-light" onClick={() => setLogoutConfirmOpen(false)}>Cancel</button><button className="button-dark" onClick={() => void signOut()}>Yes, log out <ArrowRight size={15}/></button></div></div></div>}

      {authOpen && <div className="overlay modal-overlay auth-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setAuthOpen(false); }}><div className="auth-modal"><button type="button" className="auth-close icon-button" onClick={() => setAuthOpen(false)} aria-label="Close login"><X/></button><div className="auth-modal-heading"><div className="auth-emblem">R</div><span className="eyebrow">WELCOME TO RHYTHM</span><h2>{authMode === "login" ? <>Sign in to <em>RHYTHM</em></> : authMode === "signup" ? <>Create your <em>account</em></> : <>Reset your <em>password</em></>}</h2><p>{authMode === "login" ? "Access your account, orders and saved details." : authMode === "signup" ? "Join RHYTHM and make every find yours." : "We’ll email you a secure password reset link."}</p></div><div className={`auth-tabs auth-tabs-${authMode}`}><button type="button" className={authMode === "login" || authMode === "recovery" ? "active" : ""} onClick={() => { setAuthMode("login"); setAuthError(""); }}>Sign In</button><button type="button" className={authMode === "signup" ? "active" : ""} onClick={() => { setAuthMode("signup"); setAuthError(""); }}>Register</button></div>{authMode !== "recovery" && <button type="button" className="google-auth-button" onClick={() => void signInWithGoogle()} disabled={busy}><svg className="google-logo" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z"/><path fill="#FF3D00" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/><path fill="#4CAF50" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"/><path fill="#1976D2" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z"/></svg> Continue with Google</button>}{authMode !== "recovery" && <div className="auth-or"><span>OR EMAIL</span></div>}<form onSubmit={handleAuth} className="stack-form auth-form">{authMode === "signup" && <label>Full name<input name="full_name" required placeholder="Your name" autoComplete="name"/></label>}<label>Email address<input name="email" type="email" required placeholder="Email address" autoComplete="email"/></label>{authMode !== "recovery" && <label>Password<input name="password" type="password" minLength={6} required placeholder="Password" autoComplete={authMode === "login" ? "current-password" : "new-password"}/></label>}{authMode === "login" && <button type="button" className="forgot-password-link" onClick={() => { setAuthMode("recovery"); setAuthError(""); }}>Forgot password?</button>}{authError && <div className={authError.includes("sent") || authError.includes("created") ? "auth-feedback" : "form-error"}>{authError}</div>}<button className="button-dark full-button" disabled={busy}>{busy ? "Please wait…" : authMode === "login" ? "Sign In" : authMode === "signup" ? "Create Account" : "Send Reset Link"} <ArrowRight size={16}/></button></form><div className="auth-note"><ShieldCheck size={14}/> Your account details are protected.</div></div></div>}
      {checkoutOpen && <div className="overlay modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) closeCheckout(); }}><div className="checkout-modal"><button className="modal-close icon-button" onClick={closeCheckout} aria-label="Close"><X/></button><div className="checkout-heading"><span className="eyebrow">ALMOST YOURS</span><h2>Delivery <em>details.</em></h2><p>Where should we send your lovely finds?</p></div><form className="stack-form checkout-form" onSubmit={placeOrder}><div className="form-grid"><label className="wide-field">Full name<input name="customer_name" required defaultValue={orders[0]?.customer_name || profile?.full_name || ""} placeholder="Enter Your Name"/></label><label>Mobile number<input name="phone" type="tel" required minLength={10} maxLength={15} defaultValue={orders[0]?.phone || ""} placeholder="10-digit number"/></label><label>PIN code<input name="pincode" inputMode="numeric" pattern="[0-9]{6}" required defaultValue={orders[0]?.pincode || ""} placeholder="6-digit PIN"/></label><label className="wide-field">Full delivery address<textarea name="address" required rows={2} defaultValue={orders[0]?.address || ""} placeholder="House / street / area"/></label><label>City / Town<input name="city" required defaultValue={orders[0]?.city || ""} placeholder="City or town"/></label><label>State<input name="state" required defaultValue={orders[0]?.state || "West Bengal"}/></label><label className="wide-field">Order note (optional)<textarea name="notes" rows={2} placeholder="Any delivery or customization note?"/></label></div><div className="payment-choice"><div className="payment-icon"><CreditCard/></div><div><strong>Cash on Delivery</strong><small>Pay when your order arrives.</small></div><BadgeCheck size={18}/></div><div className="checkout-total"><span>Total payable</span><strong>{money(cartTotal)}</strong></div>{checkoutError && <div className="form-error">{checkoutError}</div>}<button className="button-dark full-button" disabled={busy}>{busy ? "Placing your order…" : "Place order"} <ArrowRight size={16}/></button><p className="checkout-legal">By placing your order, you confirm that your delivery details are correct.</p></form></div></div>}

      {productFormOpen && isAdmin && <div className="overlay modal-overlay" onMouseDown={e => { if (e.target === e.currentTarget) { setProductFormOpen(false); setEditingProduct(null); } }}><div className="product-form-modal"><button className="modal-close icon-button" onClick={() => { setProductFormOpen(false); setEditingProduct(null); }} aria-label="Close"><X/></button><span className="eyebrow">CATALOGUE MANAGEMENT</span><h2>{editingProduct ? "Edit product" : "Add a product"}<em>.</em></h2><form className="stack-form" onSubmit={saveProduct}><div className="form-grid"><label className="wide-field">Product name<input name="name" required defaultValue={editingProduct?.name || ""} placeholder="e.g. Everyday Classic Tee"/></label><label>Category<select name="category" value={adminProductCategory} onChange={e => setAdminProductCategory(e.target.value as Category)}><option>T-Shirts</option><option>Mobile Covers</option><option>Customize Gifts</option></select></label><label>Price (₹)<input name="price" type="number" min="1" required defaultValue={editingProduct?.price || ""}/></label><label>Compare-at price (₹)<input name="compare_at_price" type="number" min="0" defaultValue={editingProduct?.compare_at_price || ""} placeholder="Optional"/></label><label>Stock quantity<input name="stock" type="number" min="0" required defaultValue={editingProduct?.stock ?? 1}/></label><label className="wide-field">Description<textarea name="description" rows={3} defaultValue={editingProduct?.description || ""} placeholder="Tell customers what makes it special…"/></label><label>{adminProductCategory === "Mobile Covers" ? "Mobile company names (comma separated)" : "Sizes (comma separated)"}<input name="sizes" defaultValue={editingProduct?.sizes?.join(", ") || ""} placeholder={adminProductCategory === "Mobile Covers" ? "Apple, Samsung, OnePlus" : "S, M, L, XL"}/></label><label>{adminProductCategory === "Mobile Covers" ? "Mobile models & cover colours (Company:Model; Color:Name)" : "Colours (comma separated)"}<input name="colors" defaultValue={(editingProduct?.category === "Mobile Covers" ? editingProduct.colors?.join("; ") : editingProduct?.colors?.join(", ")) || ""} placeholder={adminProductCategory === "Mobile Covers" ? "Apple:iPhone 15; Samsung:Galaxy S24; Color:Black; Color:Blue" : "Black, White, Blue"}/></label><label className="wide-field">Product photos (select multiple)<input name="images" type="file" accept="image/png,image/jpeg,image/webp" multiple/><small>Select several JPG, PNG or WEBP images. Existing images are kept; uploaded images are added.</small></label><div className="wide-field admin-gallery-list"><strong>Current gallery · {adminImageUrls.length} image(s)</strong>{adminImageUrls.map((url, index) => <div className="admin-gallery-item" key={`${url}-${index}`}><img src={url} alt={`Product image ${index + 1}`}/><span>{index === 0 ? "Main image" : `Image ${index + 1}`}</span><button type="button" className="small-outline" disabled={index === 0} onClick={() => setAdminImageUrls(items => { const next = [...items]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next; })}>↑</button><button type="button" className="small-outline" disabled={index === adminImageUrls.length - 1} onClick={() => setAdminImageUrls(items => { const next = [...items]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; return next; })}>↓</button><button type="button" className="small-danger" onClick={() => setAdminImageUrls(items => items.filter((_, i) => i !== index))}>Remove</button></div>)}</div></div><div className="toggle-row"><label><input type="checkbox" name="customizable" defaultChecked={editingProduct?.customizable || false}/> Allow customer personalization</label><label><input type="checkbox" name="is_private" defaultChecked={editingProduct ? !editingProduct.is_active : false}/> Keep product private (hide from customers)</label></div><button className="button-dark full-button" disabled={busy}>{busy ? "Saving…" : "Save product"} <Check size={16}/></button></form></div></div>}

      {notice && <div role="alert" aria-live="assertive" className={`toast ${notice.startsWith("Please select") ? "toast-error" : ""}`}>{notice.startsWith("Please select") ? <AlertCircle size={16}/> : <Check size={16}/ >}{notice}</div>}
    </main>
  );
}

function OrderCard({ order, admin, onStatusChange, products = [], onProductClick }: { order: Order; admin: boolean; onStatusChange?: (id: string, status: OrderStatus) => void; products?: Product[]; onProductClick?: (product: Product) => void }) {
  const [expanded, setExpanded] = useState(false);
  return <article className="order-card"><div className="order-card-head"><div><span className="order-reference">ORDER #{order.id.slice(0, 8).toUpperCase()}</span><strong>{money(Number(order.total_amount))}</strong><small>{dateText(order.created_at)}</small>{admin && <div className="admin-customer-contact"><strong>{order.customer_name}</strong><span>{order.phone}</span><a className="contact-icon whatsapp-contact" href={`https://wa.me/${order.phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}?text=${encodeURIComponent(`Hello ${order.customer_name}, your RHYTHM order update:\n${(order.order_items || []).map(item => `${item.product_name} × ${item.quantity} — ${money(Number(item.unit_price) * item.quantity)}`).join("\n")}\nTotal: ${money(Number(order.total_amount))}\nStatus: ${order.status}`)}`} target="_blank" rel="noreferrer" aria-label="Send order details on WhatsApp" title="WhatsApp"><MessageCircle size={16}/></a><a className="contact-icon sms-contact" href={`sms:${order.phone}?body=${encodeURIComponent(`Hello ${order.customer_name}, RHYTHM order: ${(order.order_items || []).map(item => item.product_name).join(", ")}. Amount: ${money(Number(order.total_amount))}. Status: ${order.status}.`)}`} aria-label="Send order details by SMS" title="SMS"><MessageSquare size={16}/></a></div>}</div><div className="order-actions"><span className={`order-status status-${order.status.toLowerCase()}`}>{order.status}</span>{admin && <label className="status-select"><span>Update status</span><select value={order.status} onChange={e => onStatusChange?.(order.id, e.target.value as OrderStatus)}>{STATUSES.map(status => <option key={status}>{status}</option>)}</select><ChevronDown size={13}/></label>}</div></div><div className="order-card-summary"><span>{order.order_items?.length || 0} item(s) · Cash on Delivery</span><button onClick={() => setExpanded(!expanded)}>{expanded ? "Hide details" : "View details"} <ChevronDown size={15} className={expanded ? "rotate" : ""}/></button></div><div className="order-preview-list">{order.order_items?.map(item => {
    const product = products.find(p => p.id === item.product_id);
    const image = product?.images?.[0] || product?.image_url || (product?.category === "Mobile Covers" ? "/demo/cover.svg" : product?.category === "Customize Gifts" ? "/demo/gift.svg" : "/demo/tee.svg");
    return <button type="button" className="order-preview-item" key={item.id} disabled={!product || !onProductClick} onClick={() => product && onProductClick?.(product)}><img src={image} alt={item.product_name}/><span>{item.product_name}<small>Qty: {item.quantity}</small></span><ArrowUpRight size={14}/></button>;
  })}</div>{expanded && <div className="order-details"><div className="order-line-items">{order.order_items?.map(item => <div key={item.id}><span>{item.product_name} × {item.quantity}{[item.size, item.color].filter(Boolean).length ? ` · ${[item.size, item.color].filter(Boolean).join(" / ")}` : ""}{item.customization ? ` · ${item.customization}` : ""}</span><strong>{money(Number(item.unit_price) * item.quantity)}</strong></div>)}</div><div className="delivery-details"><strong>Delivery to</strong><span>{order.customer_name} · {order.phone}</span><span>{order.address}, {order.city}, {order.state} — {order.pincode}</span>{order.notes && <small>Note: {order.notes}</small>}</div><div className="order-progress">{["Pending", "Confirmed", "Processing", "Packaged", "Shipped", "Delivered"].map((status, index) => { const current = ["Pending", "Confirmed", "Processing", "Packaged", "Shipped", "Delivered"].indexOf(order.status); return <div className={`progress-step ${current >= index && order.status !== "Cancelled" ? "done" : ""}`} key={status}><span>{current > index ? <Check size={11}/> : index + 1}</span><small>{status}</small></div>; })}</div>{order.status === "Cancelled" && <p className="cancelled-note">This order was cancelled.</p>}</div>}</article>;
}
