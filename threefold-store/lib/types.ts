export type Category = "T-Shirts" | "Mobile Covers" | "Customize Gifts";
export type OrderStatus = "Pending" | "Confirmed" | "Processing" | "Packaged" | "Shipped" | "Delivered" | "Cancelled";

export type Product = {
  id: string;
  name: string;
  description: string;
  category: Category;
  price: number;
  compare_at_price: number | null;
  image_url: string | null;
  images?: string[];
  stock: number;
  sizes: string[];
  colors: string[];
  customizable: boolean;
  is_active: boolean;
  sort_order?: number;
  created_at: string;
};

export type Profile = {
  id: string;
  email: string;
  full_name: string;
  role: "customer" | "admin";
};

export type OrderItem = {
  id: string;
  product_id: string | null;
  product_name: string;
  unit_price: number;
  quantity: number;
  size: string | null;
  color: string | null;
  customization: string | null;
};

export type Order = {
  id: string;
  user_id: string;
  customer_name: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  notes: string | null;
  total_amount: number;
  status: OrderStatus;
  payment_method: string;
  created_at: string;
  order_items: OrderItem[];
};

export type CartItem = {
  product: Product;
  quantity: number;
  size: string;
  color: string;
  customization: string;
};
