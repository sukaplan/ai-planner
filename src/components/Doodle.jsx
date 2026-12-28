import React from 'react'

export default function Doodle({ i }) {
  return (
    <svg
      viewBox="0 0 44 42"
      width="38"
      height="38"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      aria-hidden
    >
      {
        [
          <path d="M2 32C10 38 6 11 22 16C46 24 11 39 13 16C15 -3 34 11 29 24C25 36 7 29 10 16Q13 7 28 12C45 18 23 32 18 23C9 8 34 6 32 22Q31 31 41 26M11 6L9 3m-4 8-3-1m31-2 4-4" />,
          <path d="M9 34C12 29 14 17 28 13M13 24Q12 12 37 5Q37 32 13 27M20 18L21 13M19 20L27 20M13 27Q4 26 4 16Q11 18 12 22M7 37q7-2 12-1" />,
          <path d="M17 32Q2 31 4 23Q5 16 11 17C11 5 28 4 29 15Q38 12 37 21C47 27 34 34 30 32M14 22q2 3 4 0m6 0q2 3 4 0M16 29l-3 8m10-8-3 9m10-9-3 7M35 4v6m-3-3h6" />,
        ][i]
      }
    </svg>
  )
}
