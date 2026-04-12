export default function LibraryLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      {/* Header skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <div className="h-8 w-40 bg-gray-200 dark:bg-gray-800 rounded-lg animate-pulse" />
          <div className="h-5 w-28 bg-gray-200 dark:bg-gray-800 rounded-lg animate-pulse mt-2" />
        </div>
        <div className="h-12 w-32 bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse" />
      </div>

      {/* Search skeleton */}
      <div className="h-11 w-full bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse mb-6" />

      {/* Cards grid skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 bg-gray-200 dark:bg-gray-800 rounded-lg animate-pulse" />
              <div className="flex-1">
                <div className="h-5 w-40 bg-gray-200 dark:bg-gray-800 rounded animate-pulse" />
                <div className="flex gap-2 mt-2">
                  <div className="h-6 w-16 bg-gray-200 dark:bg-gray-800 rounded-full animate-pulse" />
                  <div className="h-6 w-16 bg-gray-200 dark:bg-gray-800 rounded-full animate-pulse" />
                </div>
                <div className="h-4 w-24 bg-gray-200 dark:bg-gray-800 rounded animate-pulse mt-2" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
