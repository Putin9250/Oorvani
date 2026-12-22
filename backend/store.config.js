// Your store details, in one place. Nothing here is kept in the database.
// Change a value, save the file and restart the server. Customers see it on the shop, in the policies and on invoices.
// "" or null = not set. A line that is not set is never shown to customers.
export default {
  store: {
    legalName: "", //    company name, for invoices, terms and privacy
    gstin: "", //        15 characters. GST appears on invoices once this is filled in
    address: "", //      registered address: street and area
    city: "",
    state: "", //        decides between CGST + SGST and IGST
    email: "", //        support email
    privacyEmail: "", // "" = the support email
    phone: "",
    whatsapp: "", //     with country code, numbers only, e.g. 919876543210
    hours: "", //        e.g. Mon to Sat, 10 am to 6 pm
    courtCity: "", //    city for legal disputes, "" = the city above
    story: "", //        brand story on the About page
  },
  social: { instagram: "", facebook: "", youtube: "", pinterest: "" }, // full https:// links
  delivery: {
    dispatchDays: "", //      working days to dispatch, e.g. "2 to 4"
    deliveryDays: "", //      working days to deliver after that, e.g. "3 to 7"
    refundDays: "", //        working days to refund, e.g. "5 to 7"
    shippingFee: null, //     rupees. Not set or 0 = free
    freeShippingMin: null, // free shipping from this amount
    lowStockLimit: null, //   not set = 5 pieces
    states: ["Delhi"], //     where you deliver. [] = all of India. Checkout offers only these, and the server refuses others
  },
  payments: {
    codEnabled: null, // true or false. Not set = Cash on Delivery is available
    codLimit: null, //   largest Cash on Delivery order in rupees
    codFee: null, //     extra fee in rupees
  },
  features: {
    // true or false. Not set = on
    reviews: null, stockAlerts: null, whatsapp: null, recentlyViewed: null, coupons: null,
    newDays: null, //    show a product in New Arrivals for this many days
    analyticsId: "", //  Google Analytics, G-XXXXXXX. Visitors are asked first
  },
  // Measurements in inches; the shop adds centimetres. category: "all", or a collection such as "kurtas".
  // Example: { category: "kurtas", note: "Measure over light clothing.", columns: ["Size", "Bust", "Length"], rows: [["S", "36", "44"], ["M", "38", "44.5"]] }
  sizeGuides: [],
  // Your own policy text as HTML, for example privacy: "<h2>...</h2><p>...</p>". "" = the standard text that ships with the shop.
  policies: { privacy: "", terms: "", shipping: "", returns: "", refunds: "" },
};
