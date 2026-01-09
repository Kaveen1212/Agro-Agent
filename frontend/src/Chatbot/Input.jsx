import React, { useState } from 'react'
import { API_URL } from '../config'

function Input({
  onSend,
  onStop,
  onFileUpload,
  placement = 'fixed',
  autoFocus = false,
  offsetBottom = 0,
  isLoading = false,
  isSlidebarOpen = false
}) {
  const [value, setValue] = useState('');
  const [uploadedImage, setUploadedImage] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null); // Track upload status
  const isFixed = placement === 'fixed';
  const hasText = value.trim().length > 0;
  const isDisabled = isLoading;
  const isUploading = uploadStatus === 'uploading';

  // helper to upload image to backend (used on submit)
  const uploadImage = async (file, description) => {
    const formData = new FormData();
    formData.append('file', file);

    const response = await fetch(
      `${API_URL}/api/upload_img?description=${encodeURIComponent(description)}`,
      {
        method: 'POST',
        body: formData,
        headers: {
          'accept': 'application/json',
        }
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Upload failed: ${response.statusText} - ${errorText}`);
    }

    return await response.json();
  };

  const handleSubmit = async (e) => {
    e && e.preventDefault && e.preventDefault();

    // REQUIRED: User must provide text input when uploading an image
    if (uploadedImage && !value.trim()) {
      alert('Please enter a question or description about the plant image before sending.');
      return;
    }

    if (!value.trim() && !uploadedImage) return;

    try {
      let uploadedData = uploadedImage?.uploadedData ?? null;

      // If there's an image selected but not yet uploaded, upload it now
      if (uploadedImage && !uploadedData) {
        setUploadStatus('uploading');
        const description = value.trim(); // Pass user's text directly (now guaranteed to have value)
        const result = await uploadImage(uploadedImage.file, description);

        // attach returned data to state
        setUploadedImage(prev => ({
          ...prev,
          uploadedData: result
        }));
        setUploadStatus('success');
        uploadedData = result;

        // notify parent about successful upload
        if (onFileUpload) {
          onFileUpload(uploadedImage.file, result);
        }
      }

      // Call onSend with text and uploaded image data (if any)
      if (onSend) {
        // Use the backend image URL if available, otherwise use preview URL
        const imageUrl = uploadedImage
          ? (uploadedData?.image_path
              ? `${API_URL}${uploadedData.image_path}`
              : uploadedImage.previewUrl)
          : null;

        const messageData = {
          text: value.trim(),
          image: uploadedImage ? {
            previewUrl: imageUrl,
            fileName: uploadedImage.file.name,
            fileSize: uploadedImage.file.size,
            uploadedData: uploadedData
          } : null
        };

        // Send the user's text directly (can be empty)
        const userMessage = value.trim();
        onSend(userMessage, uploadedData, messageData);
      }

      // clear text input and image preview after successful send
      setValue('');
      handleRemoveImage();
    } catch (error) {
      console.error('Upload error on submit:', error);
      setUploadStatus('error');
      alert(`Failed to upload image: ${error.message}\nPlease try again.`);
      // keep preview so user can retry or remove
    }
  };

  const handleStop = () => {
    if (onStop) onStop();
  };

  const handleInputChange = (e) => {
    setValue(e.target.value);
  };

  // Handle file selection: only create preview and set pending state — do NOT upload yet
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      // Validate file type
      const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif'];
      if (!validTypes.includes(file.type)) {
        alert('Please upload a valid image file (PNG, JPG, JPEG, or GIF)');
        e.target.value = '';
        return;
      }

      // Validate file size (e.g., max 10MB)
      const maxSize = 10 * 1024 * 1024; // 10MB
      if (file.size > maxSize) {
        alert('File size must be less than 10MB');
        e.target.value = '';
        return;
      }

      const previewUrl = URL.createObjectURL(file);
      setUploadedImage({ file, previewUrl, uploadedData: null });
      setUploadStatus('pending');
    }
    e.target.value = '';
  };

  // Remove uploaded image
  const handleRemoveImage = () => {
    if (uploadedImage?.previewUrl) {
      URL.revokeObjectURL(uploadedImage.previewUrl);
    }
    setUploadedImage(null);
    setUploadStatus(null);
  };

  // Edit/Replace image
  const handleEditImage = () => {
    document.getElementById('file-input').click();
  };

  return (
    <div
      className={
        isFixed
          ? `fixed w-full bg-transparent text-[#3d3d3d] flex justify-center px-4 py-4 z-40 pointer-events-auto transition-all duration-300 ${
              isSlidebarOpen ? 'lg:left-64 xl:left-64 lg:w-[calc(100%-16rem)] xl:w-[calc(100%-16rem)]' : 'left-0'
            }`
          : 'w-full text-[#3d3d3d]'
      }
      style={isFixed ? { bottom: `${offsetBottom}px` } : undefined}
    >
      <div className={
        isFixed
          ? 'w-full max-w-6xl lg:max-w-4xl xl:max-w-5xl mx-auto flex flex-col gap-3'
          : 'w-full flex flex-col gap-3'
      }>
        {/* Image Preview - Shows above input when image is selected */}
        {uploadedImage && (
          <div className="flex items-start gap-3 bg-transparent p-3">
            <div className="relative group">
              <img 
                src={uploadedImage.previewUrl} 
                alt="Uploaded preview" 
                className="w-32 h-32 object-cover rounded-xl"
              />
              {/* Upload status indicator */}
              {uploadStatus === 'uploading' && (
                <div className="absolute inset-0 bg-black bg-opacity-50 rounded-xl flex items-center justify-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
                </div>
              )}
              {uploadStatus === 'success' && (
                <div className="absolute top-2 right-2 bg-green-500 rounded-full p-1">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                    <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
                  </svg>
                </div>
              )}
              {uploadStatus === 'error' && (
                <div className="absolute top-2 right-2 bg-red-500 rounded-full p-1">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                  </svg>
                </div>
              )}
              {/* Overlay buttons on hover */}
              <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all duration-200 rounded-xl flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                {/* Edit button */}
                <button
                  type="button"
                  onClick={handleEditImage}
                  disabled={isUploading}
                  className="w-8 h-8 bg-white rounded-full flex items-center justify-center hover:bg-gray-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Edit image"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
                {/* Remove button */}
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  disabled={isUploading}
                  className="w-8 h-8 bg-white rounded-full flex items-center justify-center hover:bg-red-50 transition-colors text-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
                  aria-label="Remove image"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-700 truncate">
                {uploadedImage.file.name}
              </p>
              <p className="text-xs text-gray-500">
                {(uploadedImage.file.size / 1024).toFixed(1)} KB
              </p>
              {uploadedImage.uploadedData && (
                <p className="text-xs text-green-600 mt-1 font-medium">
                  ✓ Plant ID: {uploadedImage.uploadedData.plant_id}
                </p>
              )}
              {uploadStatus === 'uploading' && (
                <p className="text-xs text-blue-600 mt-1 font-medium animate-pulse">
                  Analyzing plant image...
                </p>
              )}
              {uploadStatus === 'error' && (
                <p className="text-xs text-red-600 mt-1 font-medium">
                  Upload failed. Please try again.
                </p>
              )}
              {uploadStatus === 'pending' && (
                <p className="text-xs text-amber-600 mt-1 font-medium">
                  Ready to analyze. Click send to upload.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Main Input Form */}
        <form className="flex-1" onSubmit={handleSubmit}>
          <div className="relative w-full">
            <input
              type="text"
              placeholder={
                isLoading
                  ? 'AI is responding...'
                  : uploadedImage
                    ? 'Enter your question about this plant (required)...'
                    : 'Research things type here...'
              }
              className={`w-full border border-gray-500 rounded-full pl-14 pr-14 py-4 lg:py-4 xl:py-5 focus:outline-none focus:ring-2 focus:ring-[#b5b35c] shadow-md bg-white transition-opacity ${
                isLoading ? 'opacity-60' : ''
              }`}
              value={value}
              onChange={handleInputChange}
              autoFocus={autoFocus}
              disabled={isUploading}
              style={{
                fontFamily: 'playfair-display-500, "Playfair Display", serif'
              }}
            />

            {/* File Upload Button - Inside input on the left */}
            <label 
              htmlFor="file-input"
              className={`absolute left-3 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 lg:w-10 lg:h-10 xl:w-10 xl:h-10 rounded-full bg-transparent text-gray-400 transition-colors ${
                isDisabled || isUploading ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:text-gray-600 hover:bg-gray-100'
              }`}
              title="Upload plant image for analysis"
            >
              <input 
                id="file-input"
                type="file" 
                className="hidden" 
                onChange={handleFileChange} 
                disabled={isDisabled || isUploading} 
                accept=".png,.jpg,.jpeg,.gif"
              />
              <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <path d="M9.33496 16.5V10.665H3.5C3.13273 10.665 2.83496 10.3673 2.83496 10C2.83496 9.63273 3.13273 9.33496 3.5 9.33496H9.33496V3.5C9.33496 3.13273 9.63273 2.83496 10 2.83496C10.3673 2.83496 10.665 3.13273 10.665 3.5V9.33496H16.5C16.8673 9.33496 17.165 9.63273 17.165 10C17.165 10.3673 16.8673 10.665 16.5 10.665H10.665V16.5C10.665 16.8673 10.3673 17.165 10 17.165C9.63273 17.165 9.33496 16.8673 9.33496 16.5Z" />
              </svg>
            </label>
            
            {isLoading ? (
              <button
                type="button"
                aria-label="Stop generating"
                onClick={handleStop}
                className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-full w-8 h-8 lg:w-10 lg:h-10 xl:w-10 xl:h-10 transition-all duration-200 bg-red-500 text-white hover:bg-red-600 active:scale-95"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" aria-hidden>
                  <rect x="6" y="6" width="12" height="12" rx="1" />
                </svg>
              </button>
            ) : (
              <button
                type="submit"
                aria-label="Send message"
                disabled={!hasText || isUploading}
                className={`absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center rounded-full w-8 h-8 lg:w-10 lg:h-10 xl:w-10 xl:h-10 transition-all duration-200 ${
                  !hasText || isUploading
                    ? 'bg-gray-400 text-gray-600 cursor-not-allowed opacity-50'
                    : 'bg-[#676767] text-white cursor-pointer hover:bg-[#555] active:scale-95'
                }`}
              >
                {hasText || uploadedImage ? (
                  <svg 
                    width="20" 
                    height="20" 
                    viewBox="0 0 20 20" 
                    fill="currentColor" 
                    xmlns="http://www.w3.org/2000/svg" 
                    className="w-5 h-5"
                    aria-hidden="true"
                  >
                    <path d="M8.99992 16V6.41407L5.70696 9.70704C5.31643 10.0976 4.68342 10.0976 4.29289 9.70704C3.90237 9.31652 3.90237 8.6835 4.29289 8.29298L9.29289 3.29298L9.36907 3.22462C9.76184 2.90427 10.3408 2.92686 10.707 3.29298L15.707 8.29298L15.7753 8.36915C16.0957 8.76192 16.0731 9.34092 15.707 9.70704C15.3408 10.0732 14.7618 10.0958 14.3691 9.7754L14.2929 9.70704L10.9999 6.41407V16C10.9999 16.5523 10.5522 17 9.99992 17C9.44764 17 8.99992 16.5523 8.99992 16Z" />
                  </svg>
                ) : (
                  <svg 
                    width="20" 
                    height="20" 
                    viewBox="0 0 20 20" 
                    fill="currentColor" 
                    xmlns="http://www.w3.org/2000/svg" 
                    className="w-5 h-5"
                    aria-hidden="true"
                  >
                    <path d="M7.167 15.416V4.583a.75.75 0 0 1 1.5 0v10.833a.75.75 0 0 1-1.5 0Zm4.166-2.5V7.083a.75.75 0 0 1 1.5 0v5.833a.75.75 0 0 1-1.5 0ZM3 11.25V8.75a.75.75 0 0 1 1.5 0v2.5a.75.75 0 0 1-1.5 0Zm12.5 0V8.75a.75.75 0 0 1 1.5 0v2.5a.75.75 0 0 1-1.5 0Z" />
                  </svg>
                )}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

export default Input;