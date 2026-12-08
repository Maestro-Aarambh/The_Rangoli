# The Rangoli

**An AI-enabled e-commerce and sales-inquiry platform for sanitaryware retail, with an integrated AI product advisor named Aqua.**

[Live site](https://therangoli.org/) · [Architecture](#architecture) · [Aqua](#aqua-the-ai-product-advisor) · [Getting started](#getting-started)

---

## Overview

The Rangoli is a full-stack retail platform built for a sanitaryware shop. Customers browse a structured product catalog, place orders, and ask **Aqua**, an AI product advisor, for help finding the right product. Shop staff manage the catalog, pricing and orders through an admin panel with a built-in CRM.

The platform is deployed as a **live retail pilot**: customers try the AI advisor and a limited number of real orders are processed. Customer and order analytics from the pilot guide ongoing backend improvements.

The project is split into two services that share one MongoDB Atlas database:

| Service | Role | Stack |
|---|---|---|
| **Rangoli storefront + API** | Catalog, auth, orders, admin and CRM | React, Vite, Express.js, MongoDB Atlas |
| **Aqua** | AI product advisor (RAG chatbot) | Python, FastAPI, LangChain, Pydantic |

## Features

### Storefront and catalog
- React/Vite storefront with six catalog categories and seed data for 620 products
- Product images hosted on Cloudinary, matched to products by SKU
- Express.js REST API with 79 endpoints and 13 Mongoose models

### Admin panel and CRM
- Order tracking through a built-in CRM
- Custom product rates, set per product line or per individual product
- Special discounts applied from the admin panel

### Authentication and security
- httpOnly-cookie JWT authentication
- Role-based access control with three roles
- Customers sign in with phone number and Twilio OTP; admins sign in with a password
- OTP rate limiting, search rate limiting and input sanitization

## Aqua: the AI product advisor

Aqua is a separate FastAPI service that answers product questions in natural language and recommends items from the live catalog. It reads the same MongoDB Atlas database the Express catalog API writes to, so its answers stay in sync with the shop's inventory.

**How retrieval works.** Aqua uses *filter-first hybrid retrieval*:

1. Exact SKU lookups and metadata filters narrow the catalog first.
2. MongoDB Atlas Vector Search pulls semantically similar candidates (75 candidates).
3. Voyage reranking narrows them to the top 10 results.
4. The language model answers using only those retrieved products.

**Service design**
- Four routes, including `POST /v1/chat`
- A 12-intent router that sends each message down the right path
- Pydantic validation on requests and responses
- Rate limit of 30 requests per minute
- Built with LangChain

## Architecture

```mermaid
flowchart LR
    U[Customer / Admin] --> FE[React + Vite storefront]
    FE -->|REST| API[Express.js API]
    FE -->|POST /v1/chat| AQ[Aqua - FastAPI]
    API --> DB[(MongoDB Atlas)]
    AQ --> DB
    API --> CL[Cloudinary]
    API --> TW[Twilio OTP]
    AQ --> VY[Voyage AI embeddings + rerank]
    AQ --> LLM[Language model]
```

The Express catalog API and Aqua do not call each other directly. They integrate through the shared MongoDB Atlas database, which keeps the two services independently deployable.

## Tech stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS, shadcn/ui, Framer Motion |
| Backend API | Node.js, Express.js (ES modules), Mongoose |
| AI service | Python, FastAPI, LangChain, Pydantic |
| Database | MongoDB Atlas, Atlas Vector Search |
| AI providers | Voyage AI (embeddings and reranking), GPT-4o-mini |
| Services | Cloudinary (images), Twilio (OTP) |
| DevOps | Git, GitHub Actions CI/CD |

## CI/CD

A GitHub Actions workflow acts as a gate before deployment, running `npm ci` and lint checks.

## Getting started

### Prerequisites

- Node.js
