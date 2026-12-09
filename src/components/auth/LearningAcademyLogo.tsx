import React, { useState } from 'react';
import academyLogoImg from '../../assets/images/learning_academy_logo_1796805927734.jpg';

interface LearningAcademyLogoProps {
  className?: string;
  size?: number;
}

export default function LearningAcademyLogo({ className = '', size = 44 }: LearningAcademyLogoProps) {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`select-none ${className}`}
        aria-label="Learning Academy Logo"
      >
        <rect width="100" height="100" rx="20" fill="#FFFFFF" />
        {/* Outer Royal Indigo Shield */}
        <path
          d="M50 8L85 20V47C85 68 70 84 50 92C30 84 15 68 15 47V20L50 8Z"
          fill="#EEF2FF"
          stroke="#1E1B4B"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        {/* Inner Burnished Gold Shield Accent */}
        <path
          d="M50 16L77 25.5V46.5C77 63 65 76 50 83C35 76 23 63 23 46.5V25.5L50 16Z"
          fill="#FFFFFF"
          stroke="#D97706"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {/* Open Architectural Book */}
        <path
          d="M50 42C43 38 35 38 29 41V64C35 61 43 61 50 66C57 61 65 61 71 64V41C65 38 57 38 50 42Z"
          fill="#1E1B4B"
          fillOpacity="0.12"
          stroke="#1E1B4B"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <line x1="50" y1="42" x2="50" y2="66" stroke="#1E1B4B" strokeWidth="3" strokeLinecap="round" />
        {/* Torch Flame */}
        <path
          d="M50 21C53 26 55 29 53.5 33C52.5 35 50.8 36 50 36C49.2 36 47.5 35 46.5 33C45 29 47 26 50 21Z"
          fill="#D97706"
        />
      </svg>
    );
  }

  return (
    <img
      src={academyLogoImg}
      alt="Learning Academy Premium Emblem"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`object-contain rounded-xl select-none bg-white ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
