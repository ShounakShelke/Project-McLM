/**
 * Lightweight, zero-overhead polyfills for older mobile WebViews (Android WebView / iOS WKWebView)
 * so modern libraries such as pdfjs-dist v6.x never throw at load or runtime.
 * On modern desktop & mobile browsers every branch is a no-op.
 */
(function installWebViewPolyfills() {
  try {
    // URL.parse (missing in iOS < 18 & Chrome/Android WebView < 126; used by pdfjs-dist v6.x)
    if (typeof URL !== 'undefined' && typeof (URL as unknown as { parse?: unknown }).parse !== 'function') {
      (URL as unknown as {
        parse: (url: string, base?: string | URL) => URL | null;
      }).parse = function parse(url: string, base?: string | URL): URL | null {
        try {
          return base !== undefined ? new URL(url, base) : new URL(url);
        } catch {
          return null;
        }
      };
    }

    // Promise.withResolvers (ES2024 — missing in iOS < 17.4 & older Android WebView)
    if (typeof Promise !== 'undefined' && typeof (Promise as unknown as { withResolvers?: unknown }).withResolvers !== 'function') {
      (Promise as unknown as {
        withResolvers: <T>() => {
          promise: Promise<T>;
          resolve: (value: T | PromiseLike<T>) => void;
          reject: (reason?: unknown) => void;
        };
      }).withResolvers = function withResolvers<T>() {
        let resolve!: (value: T | PromiseLike<T>) => void;
        let reject!: (reason?: unknown) => void;
        const promise = new Promise<T>((res, rej) => {
          resolve = res;
          reject = rej;
        });
        return { promise, resolve, reject };
      };
    }

    // Map.prototype.getOrInsertComputed (used by pdfjs-dist v6.x)
    const mapProto = Map.prototype as unknown as {
      getOrInsertComputed?: <K, V>(this: Map<K, V>, key: K, callbackFn: (key: K) => V) => V;
      getOrInsert?: <K, V>(this: Map<K, V>, key: K, defaultValue: V) => V;
    };
    if (typeof Map !== 'undefined' && typeof mapProto.getOrInsertComputed !== 'function') {
      Object.defineProperty(Map.prototype, 'getOrInsertComputed', {
        configurable: true,
        writable: true,
        value: function getOrInsertComputed<K, V>(this: Map<K, V>, key: K, callbackFn: (key: K) => V): V {
          if (this.has(key)) return this.get(key) as V;
          const value = callbackFn(key);
          this.set(key, value);
          return value;
        },
      });
    }
    if (typeof Map !== 'undefined' && typeof mapProto.getOrInsert !== 'function') {
      Object.defineProperty(Map.prototype, 'getOrInsert', {
        configurable: true,
        writable: true,
        value: function getOrInsert<K, V>(this: Map<K, V>, key: K, defaultValue: V): V {
          if (this.has(key)) return this.get(key) as V;
          this.set(key, defaultValue);
          return defaultValue;
        },
      });
    }

    const arrayProto = Array.prototype as unknown as {
      at?: unknown;
      findLast?: unknown;
    };

    // Array.prototype.at (missing in older iOS < 15.4 / Android WebView)
    if (typeof Array !== 'undefined' && typeof arrayProto.at !== 'function') {
      Object.defineProperty(Array.prototype, 'at', {
        configurable: true,
        writable: true,
        value: function at<T>(this: T[], index: number): T | undefined {
          const n = Math.trunc(index) || 0;
          const k = n >= 0 ? n : this.length + n;
          if (k < 0 || k >= this.length) return undefined;
          return this[k];
        },
      });
    }

    // Array.prototype.findLast (used by pdfjs-dist)
    if (typeof Array !== 'undefined' && typeof arrayProto.findLast !== 'function') {
      Object.defineProperty(Array.prototype, 'findLast', {
        configurable: true,
        writable: true,
        value: function findLast<T>(
          this: T[],
          predicate: (value: T, index: number, array: T[]) => unknown,
          thisArg?: unknown
        ): T | undefined {
          for (let i = this.length - 1; i >= 0; i--) {
            if (predicate.call(thisArg, this[i], i, this)) return this[i];
          }
          return undefined;
        },
      });
    }

    // WeakMap.prototype.getOrInsertComputed (defensive parity)
    const weakMapProto = WeakMap.prototype as unknown as {
      getOrInsertComputed?: <K extends object, V>(
        this: WeakMap<K, V>,
        key: K,
        callbackFn: (key: K) => V
      ) => V;
    };
    if (typeof WeakMap !== 'undefined' && typeof weakMapProto.getOrInsertComputed !== 'function') {
      Object.defineProperty(WeakMap.prototype, 'getOrInsertComputed', {
        configurable: true,
        writable: true,
        value: function getOrInsertComputed<K extends object, V>(
          this: WeakMap<K, V>,
          key: K,
          callbackFn: (key: K) => V
        ): V {
          if (this.has(key)) return this.get(key) as V;
          const value = callbackFn(key);
          this.set(key, value);
          return value;
        },
      });
    }
  } catch {
    // Never block app boot if a frozen runtime rejects prototype augmentation
  }
})();

export {};
