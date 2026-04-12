export default function CreateLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start">
        <div>
          <div className="mb-8">
            <div className="h-8 w-56 bg-gray-200 dark:bg-gray-800 rounded-lg animate-pulse mb-2" />
            <div className="h-5 w-80 bg-gray-200 dark:bg-gray-800 rounded-lg animate-pulse" />
          </div>

          <div className="space-y-5">
            {[...Array(5)].map((_, i) => (
              <div key={i}>
                <div className="h-4 w-24 bg-gray-200 dark:bg-gray-800 rounded animate-pulse mb-1.5" />
                <div className="h-12 w-full bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse" />
              </div>
            ))}
            <div className="h-14 w-full bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse" />
          </div>
        </div>

        <div className="space-y-6">
          <div className="h-64 w-full bg-gray-200 dark:bg-gray-800 rounded-2xl animate-pulse" />
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 p-6 h-60 animate-pulse" />
        </div>
      </div>
    </div>
  )
}
