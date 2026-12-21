import mongoose from "mongoose";

const PostSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true },
    excerpt: { type: String, default: "" },
    content: { type: String, default: "" }, // sanitised HTML
    image: { type: String, default: "" },
    imageAlt: { type: String, default: "" },
    author: { type: String, default: "Oorvani" },
    category: { type: String, default: "Styling" },
    tags: { type: [String], default: [] },
    status: { type: String, enum: ["draft", "published"], default: "draft", index: true },
    publishedAt: { type: Date, default: null }, // a future date means "scheduled"
    takeaways: { type: [String], default: [] }, // "Key takeaways" box shown above the story
    faqs: { type: [new mongoose.Schema({ q: String, a: String }, { _id: false })], default: [] }, // FAQ section + FAQPage schema
    products: { type: [String], default: [] }, // product slugs shown as "Shop this story"
    related: { type: [String], default: [] }, // slugs of posts to show as "Keep reading"
    featured: { type: Boolean, default: false },
    seo: {
      title: { type: String, default: "" },
      description: { type: String, default: "" },
      canonical: { type: String, default: "" },
      ogTitle: { type: String, default: "" },
      ogDescription: { type: String, default: "" },
      ogImage: { type: String, default: "" },
      noindex: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

export const Post = mongoose.model("Post", PostSchema);
