import React, { useState, useEffect } from "react";
import { useNotification } from "../../NotificationContext";
import {
  Edit2,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar,
  Upload,
  X,
  Download,
  UserPlus,
  ImagePlus,
} from "lucide-react";

const RECORDS_PER_PAGE = 6;

const OCCASION_OPTIONS = [
  {
    value: "Birthday",
    label: "Birthday",
    color: "bg-pink-100 text-pink-800",
    type: "employee",
  },
  {
    value: "Work Anniversary",
    label: "Work Anniversary",
    color: "bg-indigo-100 text-indigo-800",
    type: "employee",
  },
  {
    value: "Holiday",
    label: "Holiday",
    color: "bg-blue-100 text-blue-800",
    type: "occasion",
  },
  {
    value: "Special Day",
    label: "Special Day",
    color: "bg-purple-100 text-purple-800",
    type: "occasion",
  },
  {
    value: "Celebration",
    label: "Celebration",
    color: "bg-red-100 text-red-800",
    type: "occasion",
  },
  { value: "Announcement", label: "Announcement", color: "bg-yellow-100 text-yellow-800", type: "occasion" },
  { value: "Others", label: "Others", color: "bg-gray-100 text-gray-800", type: "occasion" }
];

const Quotes = () => {
  const [quotes, setQuotes] = useState([]);
  const [employeeImages, setEmployeeImages] = useState([]);
  const [occasionImages, setOccasionImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImageUploadModalOpen, setIsImageUploadModalOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    date: "",
    quote: "",
    occasion: "",
    image: null,
  });
  const [errors, setErrors] = useState({});
  
  const [newImageData, setNewImageData] = useState({
    name: "",
    image: null,
    preview: null,
  });
  const [imageUploadType, setImageUploadType] = useState("employee");

  const API_URL = import.meta.env.VITE_API_BASE_URL;
  const API_URL1 = import.meta.env.VITE_API_BASE_URL1;

  const resolveImageUrl = (url) => {
    if (!url) return "";
    if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("data:")) {
      return url;
    }
    if (url.startsWith("/api/")) {
      const base = (API_URL || "").replace(/\/api\/?$/, "");
      return `${base}${url}`;
    }
    return `${API_URL1 || API_URL || ""}${url}`;
  };

  const fetchQuotes = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/quotes`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.status) {
        setQuotes(data.quotes);
      }
    } catch (error) {
      console.error("Error fetching quotes:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployeeImages = async () => {
    try {
      const response = await fetch(`${API_URL}/quotes/images/employees`);
      
      if (!response.ok) {
        console.error(`HTTP error! status: ${response.status}`);
        return;
      }
      
      const data = await response.json();
      
      if (data.status) {
        setEmployeeImages(data.images);
      }
    } catch (error) {
      console.error("Error fetching employee images:", error);
    }
  };

  const fetchOccasionImages = async () => {
    try {
      const response = await fetch(`${API_URL}/quotes/images/occasions`);
      
      if (!response.ok) {
        console.error(`HTTP error! status: ${response.status}`);
        return;
      }
      
      const data = await response.json();
      
      if (data.status) {
        setOccasionImages(data.images);
      }
    } catch (error) {
      console.error("Error fetching occasion images:", error);
    }
  };

  useEffect(() => {
    fetchQuotes();
    fetchEmployeeImages();
    fetchOccasionImages();
  }, []);

  const handleAddNew = () => {
    setEditingQuote(null);
    setFormData({
      date: "",
      end_date: "",
      title: "",
      quote: "",
      occasion: "",
      image: null,
    });
    setSelectedImage(null);
    setErrors({});
    setIsAddModalOpen(true);
  };

  const handleEdit = (quote) => {
    setEditingQuote(quote);
    setFormData({
      date: formatDateForInput(quote.date),
      end_date: formatDateForInput(quote.end_date || quote.endDate),
      title: quote.title || "",
      quote: quote.quote,
      occasion: quote.occasion || "",
      image: null,
    });
    setSelectedImage(quote.image_url);
    setErrors({});
    setIsAddModalOpen(true);
  };

  const { notify } = useNotification();
  const [selectedIds, setSelectedIds] = useState([]);
  const [lastSelectedIndex, setLastSelectedIndex] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, ids: [], label: "" });
  const [isDeleting, setIsDeleting] = useState(false);

  const showToast = (message, type = "success") => {
    notify({
      title: type === "error" ? "Error" : "Success",
      message,
    });
  };

  const toggleSelect = (id, index = null, shiftKey = false) => {
    if (shiftKey && lastSelectedIndex !== null && index !== null) {
      const start = Math.min(lastSelectedIndex, index);
      const end = Math.max(lastSelectedIndex, index);
      const rangeIds = paginatedQuotes.slice(start, end + 1).map((q) => q.id);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
    } else {
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    }
    if (index !== null) {
      setLastSelectedIndex(index);
    }
  };

  const clearSelection = () => {
    setSelectedIds([]);
    setLastSelectedIndex(null);
  };

  const toggleSelectAll = () => {
    const visibleIds = paginatedQuotes.map((q) => q.id);
    const allVisibleSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const handleDelete = (id, title = "") => {
    setDeleteConfirm({
      open: true,
      ids: [id],
      label: title ? `"${title}"` : "this quote",
    });
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    setDeleteConfirm({
      open: true,
      ids: [...selectedIds],
      label: `${selectedIds.length} selected quote${selectedIds.length > 1 ? "s" : ""}`,
    });
  };

  const confirmDelete = async () => {
    if (!deleteConfirm.ids.length) return;
    setIsDeleting(true);
    try {
      const results = await Promise.all(
        deleteConfirm.ids.map(async (id) => {
          const response = await fetch(`${API_URL}/quotes/${id}`, {
            method: "DELETE",
          });
          const data = await response.json();
          return { id, success: Boolean(data.status), message: data.message };
        })
      );

      const deletedIds = results.filter((r) => r.success).map((r) => r.id);
      const failedCount = results.length - deletedIds.length;

      if (deletedIds.length > 0) {
        setSelectedIds((prev) => prev.filter((id) => !deletedIds.includes(id)));
        fetchQuotes();
      }
      setDeleteConfirm({ open: false, ids: [], label: "" });

      if (failedCount > 0) {
        showToast(`${deletedIds.length} deleted, ${failedCount} failed to delete.`, "error");
      } else if (deletedIds.length > 0) {
        showToast(
          deletedIds.length > 1
            ? `${deletedIds.length} quotes deleted successfully!`
            : "Quote deleted successfully!",
          "success"
        );
      }
    } catch (error) {
      console.error("Error deleting quote(s):", error);
      showToast("An error occurred while deleting the quote(s)", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDownload = (quote) => {
    console.log("Downloading quote:", quote);
    alert(`Download functionality for: "${quote.quote}"`);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "occasion" && value !== "Announcement") {
        next.end_date = "";
      }
      return next;
    });
    if (errors[name]) {
      setErrors((prev) => {
        const { [name]: removed, ...rest } = prev;
        return rest;
      });
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData((prev) => ({ ...prev, image: file }));
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDeleteEmployeeImage = async (item) => {
    if (!item?.id) return;
    if (!window.confirm(`Remove "${item.name}"?`)) return;
    try {
      const res = await fetch(`${API_URL}/quotes/images/employees/${item.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (data.status) {
        if (selectedImage === item.imageUrl) {
          setSelectedImage("");
        }
        await fetchEmployeeImages();
      } else {
        alert(data.message || "Failed to remove image");
      }
    } catch (err) {
      console.error("Error removing employee image:", err);
      alert("Error removing employee image");
    }
  };

  const handleReplaceEmployeeImage = async (item, file) => {
    if (!file || !item?.id) return;
    const fd = new FormData();
    fd.append("image", file);
    fd.append("name", item.name || "");
    fd.append("occasion", formData.occasion || "Birthday");
    try {
      const res = await fetch(`${API_URL}/quotes/images/employees/${item.id}`, {
        method: "PUT",
        body: fd,
      });
      const data = await res.json();
      if (data.status) {
        await fetchEmployeeImages();
        if (data.image?.imageUrl) {
          setSelectedImage(data.image.imageUrl);
        }
      } else {
        alert(data.message || "Failed to update image");
      }
    } catch (err) {
      console.error("Error replacing employee image:", err);
      alert("Error updating employee image");
    }
  };

  const handleSelectImage = (imageUrl) => {
    setSelectedImage(imageUrl);
    setFormData((prev) => ({ ...prev, image: null }));
  };

  const handleOpenImageUploadModal = () => {
    const type = getCurrentOccasionType();
    setImageUploadType(type);
    setNewImageData({
      name: "",
      image: null,
      preview: null,
    });
    setIsImageUploadModalOpen(true);
  };

  const handleNewImageInputChange = (e) => {
    const { name, value } = e.target;
    setNewImageData((prev) => ({ ...prev, [name]: value }));
  };

  const handleNewImageFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setNewImageData((prev) => ({ ...prev, image: file }));
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewImageData((prev) => ({ ...prev, preview: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmitNewImage = async (e) => {
    e.preventDefault();

    if (!newImageData.name.trim()) {
      alert(imageUploadType === "employee" ? "Employee name is required" : "Occasion name is required");
      return;
    }


    setIsSubmitting(true);

    try {
      const submitFormData = new FormData();
      submitFormData.append("name", newImageData.name);
      if (newImageData.occasion) {
        submitFormData.append("occasion", newImageData.occasion);
      } else if (formData.occasion) {
        submitFormData.append("occasion", formData.occasion);
      }
      submitFormData.append("image", newImageData.image);

      const endpoint = imageUploadType === "employee" 
        ? `${API_URL}/quotes/images/employees`
        : `${API_URL}/quotes/images/occasions`;

      const response = await fetch(endpoint, {
        method: "POST",
        body: submitFormData,
      });

      const data = await response.json();

      if (data.status) {
        showToast(`${imageUploadType === "employee" ? "Employee" : "Occasion"} image added successfully!`, "success");
        
        if (imageUploadType === "employee") {
          fetchEmployeeImages();
        } else {
          fetchOccasionImages();
        }
        
        setIsImageUploadModalOpen(false);
        setNewImageData({
          name: "",
          image: null,
          preview: null,
        });
      } else {
        alert(data.message || "Failed to add image");
      }
    } catch (error) {
      console.error("Error adding image:", error);
      alert("An error occurred while adding the image");
    } finally {
      setIsSubmitting(false);
    }
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.date) newErrors.date = "From Date is required";
    if (formData.end_date && formData.date && formData.end_date < formData.date) {
      newErrors.end_date = "To Date cannot be earlier than From Date";
    }
    if (!formData.quote.trim()) newErrors.quote = "Content is required";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      const submitFormData = new FormData();
      submitFormData.append("date", formData.date);
      if (formData.end_date) {
        submitFormData.append("end_date", formData.end_date);
      }
      if (formData.title) {
        submitFormData.append("title", formData.title);
      }
      submitFormData.append("quote", formData.quote);
      submitFormData.append("occasion", formData.occasion);

      if (formData.image) {
        submitFormData.append("image", formData.image);
      } else if (selectedImage) {
        submitFormData.append("imageUrl", selectedImage);
      }

      const url = editingQuote
        ? `${API_URL}/quotes/${editingQuote.id}`
        : `${API_URL}/quotes`;

      const response = await fetch(url, {
        method: editingQuote ? "PUT" : "POST",
        body: submitFormData,
      });

      const data = await response.json();

      if (data.status) {
        showToast(editingQuote ? "Quote updated successfully!" : "Quote added successfully!", "success");
        fetchQuotes();
        handleModalClose();
      } else {
        showToast(data.message || "Operation failed", "error");
      }
    } catch (error) {
      console.error("Error:", error);
      showToast(`An error occurred: ${error.message}`, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleModalClose = () => {
    setIsAddModalOpen(false);
    setEditingQuote(null);
    setFormData({
      date: "",
      end_date: "",
      title: "",
      quote: "",
      occasion: "",
      image: null,
    });
    setSelectedImage(null);
    setErrors({});
  };

  const formatDateForInput = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "";
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getCurrentOccasionType = () => {
    const option = OCCASION_OPTIONS.find((o) => o.value === formData.occasion);
    return option?.type || "employee";
  };

  const getImageList = () => {
    const type = getCurrentOccasionType();
    return type === "employee" ? employeeImages : occasionImages;
  };

  const filteredQuotes = quotes.filter(
    (q) =>
      q.quote?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.occasion?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      formatDate(q.date)?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(filteredQuotes.length / RECORDS_PER_PAGE);
  const startIndex = (currentPage - 1) * RECORDS_PER_PAGE;
  const endIndex = startIndex + RECORDS_PER_PAGE;
  const paginatedQuotes = filteredQuotes.slice(startIndex, endIndex);

  const handlePrevious = () => setCurrentPage((prev) => Math.max(prev - 1, 1));
  const handleNext = () => setCurrentPage((prev) => Math.min(prev + 1, totalPages));

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm flex flex-col h-full overflow-hidden">
      {/* Header bar */}
      <div className="flex items-center justify-between p-[0.8vw] h-[10%] flex-shrink-0">
        <div className="flex items-center gap-[0.8vw]">
          <div className="flex items-center gap-[0.5vw]">
            <span className="font-medium text-[0.95vw] text-gray-800">All Quotes</span>
            <span className="text-[0.85vw] text-gray-500">({filteredQuotes.length})</span>
          </div>
          {paginatedQuotes.length > 0 && (
            <label className="flex items-center gap-[0.35vw] text-[0.78vw] text-gray-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={
                  paginatedQuotes.length > 0 &&
                  paginatedQuotes.every((q) => selectedIds.includes(q.id))
                }
                onChange={toggleSelectAll}
                className="w-[0.95vw] h-[0.95vw] accent-black cursor-pointer"
              />
              Select All
            </label>
          )}
        </div>
        <div className="flex items-center gap-[0.5vw]">
          {selectedIds.length > 0 && (
            <>
              <button
                type="button"
                onClick={clearSelection}
                className="px-[0.8vw] py-[0.4vw] bg-gray-100 text-gray-700 border border-gray-300 rounded-full hover:bg-gray-200 text-[0.78vw] cursor-pointer"
              >
                Unselect ({selectedIds.length})
              </button>
              <button
                type="button"
                onClick={handleBulkDelete}
                className="px-[0.8vw] py-[0.4vw] bg-red-600 text-white rounded-full hover:bg-red-700 text-[0.78vw] flex items-center justify-center gap-[0.3vw] cursor-pointer"
              >
                <Trash2 size={"0.85vw"} />
                Delete Selected ({selectedIds.length})
              </button>
            </>
          )}
          <input
            type="text"
            placeholder="Search quotes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-[1vw] pr-[0.8vw] py-[0.24vw] rounded-full text-[0.9vw] bg-gray-200 focus:ring-blue-500 focus:border-blue-500"
          />
          <button
            onClick={handleAddNew}
            className="px-[0.8vw] py-[0.4vw] bg-black text-white rounded-full hover:bg-gray-800 text-[0.78vw] flex items-center justify-center cursor-pointer"
          >
            <Plus size={"1vw"} className="mr-[0.3vw]" />
            Add Quote
          </button>
        </div>
      </div>

      {/* Content area */}
      <div className="flex-1 min-h-0 overflow-auto p-[0.8vw]">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-200 p-4 space-y-3">
                <div className="h-32 bg-gray-200 rounded-lg w-full" />
                <div className="h-4 bg-gray-200 rounded w-2/3" />
                <div className="h-3 bg-gray-100 rounded w-1/3" />
              </div>
            ))}
          </div>
        ) : filteredQuotes.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-gray-500">
            <div className="text-[4vw] mb-[1vw]">📝</div>
            <p className="text-[1.1vw] font-medium mb-[0.5vw]">No quotes found</p>
            <p className="text-[1vw] text-gray-400">
              {searchTerm ? "Try adjusting your search" : "Add your first quote to get started"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-[1vw]">
            {paginatedQuotes.map((q, idx) => {
              const isSelected = selectedIds.includes(q.id);
              return (
              <div
                key={q.id}
                className={`bg-white rounded-xl shadow-md border overflow-hidden hover:shadow-lg transition-shadow duration-300 ${
                  isSelected ? "border-red-400 ring-2 ring-red-200" : "border-gray-200"
                }`}
              >
                <div className="relative h-[12vw] overflow-hidden">
                  <img
                    src={resolveImageUrl(q.image_url)}
                    alt="Quote"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-[0.5vw] left-[0.5vw] flex items-center gap-[0.35vw]">
                    <label
                      className="flex items-center bg-white/90 backdrop-blur-sm rounded-full p-[0.25vw] cursor-pointer"
                      title="Select quote (Shift+Click for range)"
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => toggleSelect(q.id, idx, e.nativeEvent?.shiftKey)}
                        className="w-[0.95vw] h-[0.95vw] accent-red-600 cursor-pointer"
                      />
                    </label>
                    <div className="bg-white/90 backdrop-blur-sm rounded-full px-[0.6vw] py-[0.2vw]">
                      <span className="text-[0.75vw] font-medium">{q.occasion || "General"}</span>
                    </div>
                  </div>
                  <div className="absolute top-[0.5vw] right-[0.5vw] flex gap-[0.3vw]">
                    <button onClick={() => handleEdit(q)} className="p-[0.35vw] bg-white/90 backdrop-blur-sm rounded-full hover:bg-white cursor-pointer">
                      <Edit2 size={"0.9vw"} className="text-blue-600" />
                    </button>
                    <button onClick={() => handleDelete(q.id, q.title)} className="p-[0.35vw] bg-white/90 backdrop-blur-sm rounded-full hover:bg-white cursor-pointer">
                      <Trash2 size={"0.9vw"} className="text-red-600" />
                    </button>
                  </div>
                </div>

                <div className="p-[0.8vw]">
                  <div className="flex items-center justify-between mb-[0.5vw]">
                    <div className="text-[0.75vw] text-gray-500 font-medium">
                      {formatDate(q.date)}
                      {q.end_date && q.end_date !== q.date && ` - ${formatDate(q.end_date)}`}
                    </div>
                    <button onClick={() => handleDownload(q)} className="text-gray-600 hover:text-blue-600 cursor-pointer">
                      <Download size={"0.9vw"} />
                    </button>
                  </div>
                  {q.title && (
                    <h4 className="text-[0.9vw] font-bold text-gray-900 mb-[0.2vw] truncate">
                      {q.title}
                    </h4>
                  )}
                  <p className="text-[0.85vw] text-gray-800 font-medium whitespace-pre-wrap line-clamp-4">{q.quote}</p>
                </div>
              </div>
            );
            })}
          </div>
        )}
      </div>

      {/* Pagination */}
      {!loading && filteredQuotes.length > 0 && (
        <div className="flex items-center justify-between px-[0.8vw] py-[0.5vw] h-[10%]">
          <div className="text-[0.85vw] text-gray-600">
            Showing {startIndex + 1} to {Math.min(endIndex, filteredQuotes.length)} of {filteredQuotes.length} entries
          </div>
          <div className="flex items-center gap-[0.5vw]">
            <button
              onClick={handlePrevious}
              disabled={currentPage === 1}
              className="px-[0.8vw] py-[0.4vw] flex items-center gap-[0.3vw] bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed text-[0.85vw] transition cursor-pointer"
            >
              <ChevronLeft size={"1vw"} />
              Previous
            </button>
            <span className="text-[0.85vw] text-gray-600 px-[0.5vw]">
              Page {currentPage} of {totalPages}
            </span>
            <button
              onClick={handleNext}
              disabled={currentPage === totalPages}
              className="px-[0.8vw] py-[0.4vw] flex items-center gap-[0.3vw] bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed text-[0.85vw] transition cursor-pointer"
            >
              Next
              <ChevronRight size={"1vw"} />
            </button>
          </div>
        </div>
      )}

      {/* Add/Edit Quote Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl w-[50vw] max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-[1vw] border-b border-gray-200 flex-shrink-0">
              <h2 className="text-[1.1vw] font-semibold text-gray-800">
                {editingQuote ? "Edit Quote" : "Add New Quote"}
              </h2>
              <button onClick={handleModalClose} className="p-[0.3vw] hover:bg-gray-100 rounded-full transition-colors cursor-pointer">
                <X size={"1.2vw"} className="text-gray-500" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
              <div className="flex-1 overflow-y-auto p-[1.2vw]">
                <div className="space-y-[1vw]">
                  <div className="grid grid-cols-3 gap-[1vw]">
                    <div>
                      <label className="block text-[0.92vw] font-semibold text-gray-900 mb-[0.4vw]">
                        From Date <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Calendar className="w-[1vw] h-[1vw] absolute left-[0.8vw] top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          name="date"
                          type="date"
                          value={formData.date}
                          onChange={handleInputChange}
                          className={`w-full pl-[2.5vw] pr-[0.8vw] py-[0.5vw] border rounded-full text-[0.9vw] focus:outline-none focus:ring-2 focus:ring-black ${errors.date ? "border-red-500" : "border-gray-300"}`}
                        />
                      </div>
                      {errors.date && <p className="text-red-500 text-[0.75vw] mt-[0.3vw]">{errors.date}</p>}
                    </div>

                    <div>
                      <label className="block text-[0.92vw] font-semibold text-gray-900 mb-[0.4vw]">
                        To Date <span className="text-gray-400 font-normal">{formData.occasion === "Announcement" ? "(Optional)" : "(Announcement Only)"}</span>
                      </label>
                      <div className="relative">
                        <Calendar className="w-[1vw] h-[1vw] absolute left-[0.8vw] top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          name="end_date"
                          type="date"
                          value={formData.end_date}
                          onChange={handleInputChange}
                          disabled={!formData.date || formData.occasion !== "Announcement"}
                          min={formData.date || undefined}
                          className={`w-full pl-[2.5vw] pr-[0.8vw] py-[0.5vw] border rounded-full text-[0.9vw] focus:outline-none focus:ring-2 focus:ring-black ${errors.end_date ? "border-red-500" : "border-gray-300"} ${!formData.date || formData.occasion !== "Announcement" ? "bg-gray-100 cursor-not-allowed text-gray-400" : ""}`}
                        />
                      </div>
                      {errors.end_date && <p className="text-red-500 text-[0.75vw] mt-[0.3vw]">{errors.end_date}</p>}
                    </div>

                    <div>
                      <label className="block text-[0.92vw] font-semibold text-gray-900 mb-[0.4vw]">Occasion</label>
                      <select
                        name="occasion"
                        value={formData.occasion}
                        onChange={handleInputChange}
                        className="w-full px-[0.8vw] py-[0.5vw] border border-gray-300 rounded-full text-[0.9vw] focus:outline-none focus:ring-2 focus:ring-black appearance-none bg-white"
                        style={{ 
                          backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%236b7280' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='m6 8 4 4 4-4'/%3e%3c/svg%3e")`,
                          backgroundPosition: 'right 0.5rem center',
                          backgroundRepeat: 'no-repeat',
                          backgroundSize: '1.5em 1.5em'
                        }}
                      >
                        <option value="">None</option>
                        {OCCASION_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[0.92vw] font-semibold text-gray-900 mb-[0.4vw]">
                      Title / Heading <span className="text-gray-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      name="title"
                      type="text"
                      value={formData.title}
                      onChange={handleInputChange}
                      placeholder="Enter announcement title or headline..."
                      className="w-full px-[0.8vw] py-[0.5vw] border border-gray-300 rounded-lg text-[0.9vw] focus:outline-none focus:ring-2 focus:ring-black"
                    />
                  </div>

                  <div>
                    <label className="block text-[0.92vw] font-semibold text-gray-900 mb-[0.4vw]">
                      Content <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      name="quote"
                      value={formData.quote}
                      onChange={handleInputChange}
                      rows={4}
                      className={`w-full px-[0.8vw] py-[0.6vw] border rounded-lg text-[0.9vw] focus:outline-none focus:ring-2 focus:ring-black resize-vertical whitespace-pre-wrap ${errors.quote ? "border-red-500" : "border-gray-300"}`}
                      placeholder="Enter announcement text or quote..."
                    />
                    {errors.quote && <p className="text-red-500 text-[0.75vw] mt-[0.3vw]">{errors.quote}</p>}
                  </div>

                  {formData.occasion && getImageList().length >= 0 && (
                    <div>
                      <label className="block text-[0.92vw] font-semibold text-gray-900 mb-[0.4vw]">
                        {getCurrentOccasionType() === "employee" ? "Select Employee" : "Select Image"}
                        <span className="text-[0.7vw] font-normal text-gray-500 ml-[0.3vw]">(Click to select)</span>
                      </label>
                      <div className="grid grid-cols-5 gap-[0.5vw]">
                        {getImageList().map((item) => (
                          <div
                            key={item.id}
                            className={`relative cursor-pointer group rounded-lg overflow-hidden border-2 transition-all ${
                              selectedImage === item.imageUrl
                                ? "border-blue-500 ring-2 ring-blue-200"
                                : "border-gray-200 hover:border-blue-300"
                            }`}
                            onClick={() => handleSelectImage(item.imageUrl)}
                          >
                            <div className="w-full aspect-square overflow-hidden">
                              <img
                                src={resolveImageUrl(item.imageUrl)}
                                alt={item.name}
                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-200"
                              />
                            </div>
                            {getCurrentOccasionType() === "employee" && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute top-[0.25vw] right-[0.25vw] flex items-center gap-[0.22vw] z-10"
                              >
                                <label
                                  title="Replace image"
                                  className="bg-white/95 hover:bg-blue-600 text-gray-700 hover:text-white p-[0.28vw] rounded-md shadow-md cursor-pointer transition-colors"
                                >
                                  <Edit2 size={"0.8vw"} />
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const file = e.target.files?.[0];
                                      if (file) handleReplaceEmployeeImage(item, file);
                                      e.target.value = "";
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  title="Remove image"
                                  onClick={() => handleDeleteEmployeeImage(item)}
                                  className="bg-white/95 hover:bg-red-600 text-gray-700 hover:text-white p-[0.28vw] rounded-md shadow-md cursor-pointer transition-colors"
                                >
                                  <Trash2 size={"0.8vw"} />
                                </button>
                              </div>
                            )}
                            {getCurrentOccasionType() === "employee" && (
                              <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-[0.65vw] px-[0.3vw] py-[0.2vw] truncate">
                                {item.name}
                              </div>
                            )}
                          </div>
                        ))}
                        
                        <div 
                          className="relative cursor-pointer group rounded-lg overflow-hidden border-2 border-dashed border-gray-300 hover:border-blue-400 hover:bg-gray-50 transition-all"
                          onClick={handleOpenImageUploadModal}
                        >
                          <div className="w-full aspect-square flex flex-col items-center justify-center">
                            <Plus size={"1.5vw"} className="text-gray-400 group-hover:text-blue-500 mb-[0.2vw]" />
                            <span className="text-[0.65vw] text-gray-500 group-hover:text-blue-500 text-center px-[0.2vw]">
                              Add {getCurrentOccasionType() === "employee" ? "Employee" : "Image"}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[0.92vw] font-semibold text-gray-900 mb-[0.4vw]">
                      Image Upload <span className="text-red-500">(Optional)</span>
                      <span className="text-[0.7vw] font-normal text-gray-500 ml-[0.3vw]">
                        {formData.occasion ? "(Or upload custom image)" : "(Upload image)"}
                      </span>
                    </label>
                    <div className={`border-2 border-dashed rounded-lg p-[1.2vw] text-center transition ${
                        selectedImage ? "border-blue-500 bg-blue-50" : "border-gray-300 hover:border-blue-400 hover:bg-gray-50"
                      }`}>
                      <input
                        type="file"
                        id="image-upload"
                        accept="image/*"
                        onChange={handleImageChange}
                        className="hidden"
                      />
                      <label htmlFor="image-upload" className="cursor-pointer flex flex-col items-center">
                        {selectedImage ? (
                          <div className="space-y-[0.4vw]">
                            <div className="w-[8vw] h-[8vw] mx-auto rounded-lg overflow-hidden border border-gray-200">
                              <img
                                src={resolveImageUrl(selectedImage)}
                                alt="Preview"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <p className="text-[0.8vw] text-gray-600">Click to change image</p>
                          </div>
                        ) : (
                          <>
                            <Upload className="mx-auto text-gray-400 mb-[0.4vw]" size={"2vw"} />
                            <p className="text-[0.85vw] text-gray-600 mb-[0.2vw]">
                              <span className="text-blue-600">Click to upload</span> or drag and drop
                            </p>
                            <p className="text-[0.7vw] text-gray-500">PNG, JPG, GIF up to 5MB</p>
                          </>
                        )}
                      </label>
                    </div>
                    {errors.image && <p className="text-red-500 text-[0.75vw] mt-[0.3vw]">{errors.image}</p>}
                  </div>
                </div>
              </div>

              <div className="border-t border-gray-200 px-[1vw] py-[0.8vw] flex items-center justify-end gap-[0.5vw]">
                <button
                  type="button"
                  onClick={handleModalClose}
                  disabled={isSubmitting}
                  className="px-[1vw] py-[0.4vw] text-[0.85vw] text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-[1vw] py-[0.4vw] text-[0.85vw] text-white bg-black rounded-lg hover:bg-gray-800 transition-colors flex items-center gap-[0.3vw] min-w-[5vw] justify-center disabled:opacity-70 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <div className="animate-spin rounded-full h-[0.8vw] w-[0.8vw] border-b-2 border-white"></div>
                      <span>{editingQuote ? "Updating..." : "Submitting..."}</span>
                    </>
                  ) : editingQuote ? "Update" : "Submit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Image Upload Modal */}
      {isImageUploadModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[60]">
          <div className="bg-white rounded-xl shadow-xl w-[30vw]">
            <div className="flex items-center justify-between p-[1vw] border-b border-gray-200">
              <h2 className="text-[1.1vw] font-semibold text-gray-800 flex items-center gap-[0.4vw]">
                {imageUploadType === "employee" ? (
                  <>
                    <UserPlus size={"1.2vw"} />
                    Add Employee Image
                  </>
                ) : (
                  <>
                    <ImagePlus size={"1.2vw"} />
                    Add Occasion Image
                  </>
                )}
              </h2>
              <button
                onClick={() => setIsImageUploadModalOpen(false)}
                className="p-[0.3vw] hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
              >
                <X size={"1.2vw"} className="text-gray-500" />
              </button>
            </div>
            
            <form onSubmit={handleSubmitNewImage} className="p-[1vw]">
              <div className="space-y-[1vw]">
                <div>
                  <label className="block text-[0.92vw] font-semibold text-gray-900 mb-[0.4vw]">
                    {imageUploadType === "employee" ? "Employee Name" : "Occasion Name"}
                    <span className="text-red-500 ml-[0.2vw]">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={newImageData.name}
                    onChange={handleNewImageInputChange}
                    placeholder={imageUploadType === "employee" ? "Enter employee name" : "Enter occasion name"}
                    className="w-full px-[0.8vw] py-[0.5vw] border border-gray-300 rounded-lg text-[0.9vw] focus:outline-none focus:ring-2 focus:ring-black"
                  />
                </div>

                <div>
                  <label className="block text-[0.92vw] font-semibold text-gray-900 mb-[0.4vw]">
                    Target HR Resource Subfolder
                  </label>
                  <select
                    name="occasion"
                    value={newImageData.occasion || ""}
                    onChange={handleNewImageInputChange}
                    className="w-full px-[0.8vw] py-[0.5vw] border border-gray-300 rounded-lg text-[0.9vw] focus:outline-none focus:ring-2 focus:ring-black bg-white"
                  >
                    <option value="">Default ({imageUploadType === "employee" ? "Birthday" : "Holiday"})</option>
                    {OCCASION_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[0.92vw] font-semibold text-gray-900 mb-[0.4vw]">
                    Image <span className="text-red-500 ml-[0.2vw]">*</span>
                  </label>
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-[1vw] hover:border-blue-400 hover:bg-gray-50 transition">
                    <input
                      type="file"
                      id="new-image-upload"
                      accept="image/*"
                      onChange={handleNewImageFileChange}
                      className="hidden"
                    />
                    <label htmlFor="new-image-upload" className="cursor-pointer flex flex-col items-center">
                      {newImageData.preview ? (
                        <div className="space-y-[0.4vw]">
                          <div className="w-[8vw] h-[8vw] mx-auto rounded-lg overflow-hidden border border-gray-200">
                            <img
                              src={newImageData.preview}
                              alt="Preview"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <p className="text-[0.8vw] text-gray-600 text-center">Click to change image</p>
                        </div>
                      ) : (
                        <>
                          <Upload className="mx-auto text-gray-400 mb-[0.4vw]" size={"2vw"} />
                          <p className="text-[0.85vw] text-gray-600 mb-[0.2vw]">
                            <span className="text-blue-600">Click to upload</span>
                          </p>
                          <p className="text-[0.7vw] text-gray-500">PNG, JPG, GIF up to 5MB</p>
                        </>
                      )}
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-[0.5vw] mt-[1.2vw]">
                <button
                  type="button"
                  onClick={() => setIsImageUploadModalOpen(false)}
                  disabled={isSubmitting}
                  className="px-[1vw] py-[0.4vw] text-[0.85vw] text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-[1vw] py-[0.4vw] text-[0.85vw] text-white bg-black rounded-lg hover:bg-gray-800 transition-colors flex items-center gap-[0.3vw] min-w-[6vw] justify-center disabled:opacity-70 cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <div className="animate-spin rounded-full h-[0.8vw] w-[0.8vw] border-b-2 border-white"></div>
                      <span>Adding...</span>
                    </>
                  ) : (
                    "Add Image"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Custom Delete Confirmation Popup */}
      {deleteConfirm.open && (
        <div className="fixed inset-0 z-[1000] bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-gray-200 w-full max-w-md p-6">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-base font-semibold text-gray-900">
                  {deleteConfirm.ids.length > 1 ? "Delete Selected Quotes" : "Delete Quote"}
                </h3>
                <p className="text-sm text-gray-600 mt-1">
                  Are you sure you want to delete {deleteConfirm.label}? This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeleteConfirm({ open: false, ids: [], label: "" })}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDelete}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Quotes;