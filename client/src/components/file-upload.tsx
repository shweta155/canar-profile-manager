import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Upload, Camera, User } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface FileUploadProps {
  accept: string;
  allowedExtensions?: string[];
  onUpload: (file: File) => void;
  children: React.ReactNode;
  disabled?: boolean;
  maxSize?: number; // in bytes
}

export function FileUpload({
  accept,
  allowedExtensions,
  onUpload,
  children,
  disabled,
  maxSize = 5 * 1024 * 1024,
}: FileUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleClick = () => {
    if (!disabled) {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (allowedExtensions && allowedExtensions.length > 0) {
        const ext = file.name.includes(".") ? `.${file.name.split(".").pop()?.toLowerCase()}` : "";
        if (!allowedExtensions.includes(ext)) {
          toast({
            title: "Invalid file format",
            description: `Allowed formats: ${allowedExtensions.join(", ")}`,
            variant: "destructive",
          });
          event.target.value = "";
          return;
        }
      }
      if (file.size > maxSize) {
        toast({
          title: "File too large",
          description: `Please select a file smaller than ${Math.round(maxSize / 1024 / 1024)}MB`,
          variant: "destructive",
        });
        event.target.value = "";
        return;
      }
      onUpload(file);
    }
    // Reset the input value to allow selecting the same file again
    event.target.value = "";
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        style={{ display: "none" }}
      />
      <div onClick={handleClick} style={{ cursor: disabled ? "not-allowed" : "pointer" }}>
        {children}
      </div>
    </>
  );
}

export function PhotoUpload({
  onUpload,
  currentPhoto,
  disabled,
}: {
  onUpload: (file: File) => void;
  currentPhoto?: string;
  disabled?: boolean;
}) {
  return (
    <FileUpload
      accept=".jpg,.jpeg,.png,image/jpeg,image/png"
      allowedExtensions={[".jpg", ".jpeg", ".png"]}
      onUpload={onUpload}
      disabled={disabled}
      maxSize={5 * 1024 * 1024} // 5MB
    >
      <div className="flex items-center space-x-4">
        <div className="h-16 w-16 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden">
          {currentPhoto ? (
            <img src={currentPhoto} alt="Profile" className="h-16 w-16 rounded-full object-cover" />
          ) : (
            <User className="h-6 w-6 text-gray-400" />
          )}
        </div>
        {!disabled && (
          <div>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Upload profile photo"
              title="Upload profile photo"
            >
              <Camera className="h-4 w-4" />
            </Button>
            <p className="text-xs text-slate-500 mt-1">JPEG or PNG, max 5MB</p>
          </div>
        )}
      </div>
    </FileUpload>
  );
}

export function CVUpload({
  onUpload,
  disabled,
}: {
  onUpload: (file: File) => void;
  disabled?: boolean;
}) {
  return (
    <FileUpload
      accept=".pdf,.doc,.docx"
      allowedExtensions={[".pdf", ".doc", ".docx"]}
      onUpload={onUpload}
      disabled={disabled}
      maxSize={10 * 1024 * 1024} // 10MB
    >
      <button
        type="button"
        disabled={disabled}
        className="w-full border-2 border-dashed border-gray-300 rounded-md p-6 text-center hover:border-gray-400 transition-colors"
      >
        <Upload className="mx-auto h-8 w-8 text-gray-400 mb-2" />
        <p className="text-sm text-gray-600">
          {disabled ? "CV upload disabled in preview mode" : "Click to upload your CV (PDF, DOC)"}
        </p>
      </button>
    </FileUpload>
  );
}
