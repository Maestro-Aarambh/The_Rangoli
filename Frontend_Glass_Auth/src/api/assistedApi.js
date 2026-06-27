import { apiRequest } from "@/api/http";

export function searchCustomers(search) {
  const params = new URLSearchParams({ search });
  return apiRequest(`/assisted/customers?${params}`);
}

export function sendCustomerOtp(phone) {
  return apiRequest("/assisted/customers/send-otp", {
    method: "POST",
    body: { phone },
  });
}

export function verifyCustomerOtp({ phone, otp, name }) {
  return apiRequest("/assisted/customers/verify-otp", {
    method: "POST",
    body: { phone, otp, ...(name ? { name } : {}) },
  });
}

export function postAssistedEnquiry(payload) {
  return apiRequest("/assisted/enquiry", { method: "POST", body: payload });
}
