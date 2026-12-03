export default function EdugoLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="36" height="36" rx="10" className="fill-[#141519] dark:fill-[#F7F6F3]" />
      <path
        d="M11 11.5H25V14.7H14.6V16.6H22.6V19.6H14.6V21.5H25V24.7H11V11.5Z"
        className="fill-[#F7F6F3] dark:fill-[#141519]"
      />
      <circle cx="25.5" cy="11.5" r="2.2" fill="#0F766E" />
    </svg>
  );
}
