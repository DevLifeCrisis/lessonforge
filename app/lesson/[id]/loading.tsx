export default function LessonLoading() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      {/* Back nav skeleton */}
      <div className="h-6 w-32 bg-gray-200 dark:bg-gray-800 rounded animate-pulse mb-6" />

      {/* Title skeleton */}
      <div className="mb-6">
        <div className="h-9 w-96 bg-gray-200 dark:bg-gray-800 rounded-lg animate-pulse" />
        <div className="flex gap-3 mt-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-5 w-20 bg-gray-200 dark:bg-gray-800 rounded animate-pulse" />
          ))}
        </div>
      </div>

      {/* Toolbar skeleton */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-t-xl px-3 py-2 h-12 animate-pulse" />

      {/* Editor skeleton */}
      <div className="bg-white dark:bg-gray-900 border border-t-0 border-gray-200 dark:border-gray-700 rounded-b-xl min-h-[500px] p-6">
        <div className="space-y-3">
          {['w-3/4', 'w-full', 'w-5/6', 'w-2/3', 'w-full', 'w-4/5', 'w-3/4', 'w-full', 'w-5/6', 'w-2/3', 'w-full', 'w-4/5'].map((width, i) => (
            <div
              key={i}
              className={`${width} bg-gray-200 dark:bg-gray-800 rounded animate-pulse`}
              style={{ height: '16px' }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
