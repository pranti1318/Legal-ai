import axios from "axios";
import toast from "react-hot-toast";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
  timeout: 30000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("legalai_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;

    // Redirect to login on 401
    if (error.response?.status === 401) {
      localStorage.removeItem("legalai_token");
      localStorage.removeItem("legalai_user");
      window.location.href = "/login";
      return Promise.reject(error);
    }

    // One silent retry for network/server errors (no toast, no delay)
    const isRetryable =
      !config?.__retried &&
      (error.code === "ECONNABORTED" ||
        error.code === "ERR_NETWORK" ||
        (error.response?.status >= 500 && error.response?.status !== 501));

    if (isRetryable) {
      config.__retried = true;
      return api(config);
    }

    // Show error toast only on final failure — use a fixed id so
    // rapid/repeated calls never stack duplicate toasts.
    // Suppress toasts for background/health/polling calls.
    const url = config?.url || "";
    const isSilentUrl =
      url.includes("/health") ||
      url.includes("/lawyers") ||
      url.includes("/appointments");

    if (error.response?.status === 429) {
      toast.error("Too many requests. Please slow down.", { id: "api-429" });
    } else if (error.response?.status >= 500 && !isSilentUrl) {
      const msg =
        error.response?.data?.message ||
        error.response?.data?.error ||
        "Something went wrong. Please try again.";
      toast.error(msg, { id: "api-500" });
    }

    return Promise.reject(error);
  },
);

export const createFormDataApi = (data, options = {}) => {
  const formData = new FormData();
  Object.keys(data).forEach((key) => {
    if (Array.isArray(data[key])) {
      data[key].forEach((item) => formData.append(key, item));
    } else if (data[key] !== undefined && data[key] !== null) {
      formData.append(key, data[key]);
    }
  });

  return api.post(options.endpoint || "/upload", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
    timeout: options.timeout || 60000,
    ...options,
  });
};

export default api;
