const isMessagePort = value => {
  return value && value instanceof MessagePort;
};
const isMessagePortMain = value => {
  return value && value.constructor && value.constructor.name === 'MessagePortMain';
};
const isOffscreenCanvas = value => {
  return typeof OffscreenCanvas !== 'undefined' && value instanceof OffscreenCanvas;
};
const isInstanceOf = (value, constructorName) => {
  return value?.constructor?.name === constructorName;
};
const isSocket = value => {
  return isInstanceOf(value, 'Socket');
};
const transferrables = [isMessagePort, isMessagePortMain, isOffscreenCanvas, isSocket];
const isTransferrable = value => {
  for (const fn of transferrables) {
    if (fn(value)) {
      return true;
    }
  }
  return false;
};
const walkValue = (value, transferrables, isTransferrable) => {
  if (!value) {
    return;
  }
  if (isTransferrable(value)) {
    transferrables.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walkValue(item, transferrables, isTransferrable);
    }
    return;
  }
  if (typeof value === 'object') {
    for (const property of Object.values(value)) {
      walkValue(property, transferrables, isTransferrable);
    }
  }
};
const getTransferrables = value => {
  const transferrables = [];
  walkValue(value, transferrables, isTransferrable);
  return transferrables;
};
const attachEvents = that => {
  const handleMessage = (...args) => {
    const data = that.getData(...args);
    that.dispatchEvent(new MessageEvent('message', {
      data
    }));
  };
  that.onMessage(handleMessage);
  const handleClose = event => {
    that.dispatchEvent(new Event('close'));
  };
  that.onClose(handleClose);
};
class Ipc extends EventTarget {
  constructor(rawIpc) {
    super();
    this._rawIpc = rawIpc;
    attachEvents(this);
  }
}
const readyMessage = 'ready';
const getData$2 = event => {
  return event.data;
};
const listen$8 = ({
  port
}) => {
  return port;
};
const signal$9 = port => {
  port.postMessage(readyMessage);
};
class IpcChildWithMessagePort extends Ipc {
  getData(event) {
    return getData$2(event);
  }
  send(message) {
    this._rawIpc.postMessage(message);
  }
  sendAndTransfer(message) {
    const transfer = getTransferrables(message);
    this._rawIpc.postMessage(message, transfer);
  }
  dispose() {
    // ignore
  }
  onClose(callback) {
    // ignore
  }
  onMessage(callback) {
    this._rawIpc.addEventListener('message', callback);
    this._rawIpc.start();
  }
}
const wrap$g = port => {
  return new IpcChildWithMessagePort(port);
};
const IpcChildWithMessagePort$1 = {
  __proto__: null,
  listen: listen$8,
  signal: signal$9,
  wrap: wrap$g
};
const listen$7 = () => {
  // @ts-ignore
  if (typeof WorkerGlobalScope === 'undefined') {
    throw new TypeError('module is not in web worker scope');
  }
  return globalThis;
};
const signal$8 = global => {
  global.postMessage(readyMessage);
};
class IpcChildWithModuleWorker extends Ipc {
  getData(event) {
    return getData$2(event);
  }
  send(message) {
    // @ts-ignore
    this._rawIpc.postMessage(message);
  }
  sendAndTransfer(message) {
    const transfer = getTransferrables(message);
    // @ts-ignore
    this._rawIpc.postMessage(message, transfer);
  }
  dispose() {
    // ignore
  }
  onClose(callback) {
    // ignore
  }
  onMessage(callback) {
    this._rawIpc.addEventListener('message', callback);
  }
}
const wrap$f = global => {
  return new IpcChildWithModuleWorker(global);
};
const IpcChildWithModuleWorker$1 = {
  __proto__: null,
  listen: listen$7,
  signal: signal$8,
  wrap: wrap$f
};

class CommandNotFoundError extends Error {
  constructor(command) {
    super(`Command not found ${command}`);
    this.name = 'CommandNotFoundError';
  }
}
const commands = Object.create(null);
const register = commandMap => {
  Object.assign(commands, commandMap);
};
const getCommand = key => {
  return commands[key];
};
const execute = (command, ...args) => {
  const fn = getCommand(command);
  if (!fn) {
    throw new CommandNotFoundError(command);
  }
  return fn(...args);
};

const Two$1 = '2.0';
const callbacks = Object.create(null);
const get = id => {
  return callbacks[id];
};
const remove = id => {
  delete callbacks[id];
};
class JsonRpcError extends Error {
  constructor(message) {
    super(message);
    this.name = 'JsonRpcError';
  }
}
const NewLine = '\n';
const DomException = 'DOMException';
const ReferenceError$1 = 'ReferenceError';
const SyntaxError$1 = 'SyntaxError';
const TypeError$1 = 'TypeError';
const getErrorConstructor = (message, type) => {
  if (type) {
    switch (type) {
      case DomException:
        return DOMException;
      case ReferenceError$1:
        return ReferenceError;
      case SyntaxError$1:
        return SyntaxError;
      case TypeError$1:
        return TypeError;
      default:
        return Error;
    }
  }
  if (message.startsWith('TypeError: ')) {
    return TypeError;
  }
  if (message.startsWith('SyntaxError: ')) {
    return SyntaxError;
  }
  if (message.startsWith('ReferenceError: ')) {
    return ReferenceError;
  }
  return Error;
};
const constructError = (message, type, name) => {
  const ErrorConstructor = getErrorConstructor(message, type);
  if (ErrorConstructor === DOMException && name) {
    return new ErrorConstructor(message, name);
  }
  if (ErrorConstructor === Error) {
    const error = new Error(message);
    if (name && name !== 'VError') {
      Object.defineProperty(error, 'name', {
        configurable: true,
        value: name
      });
    }
    return error;
  }
  return new ErrorConstructor(message);
};
const joinLines = lines => {
  return lines.join(NewLine);
};
const splitLines = lines => {
  return lines.split(NewLine);
};
const getCurrentStack = () => {
  const stackLinesToSkip = 3;
  const currentStack = joinLines(splitLines(new Error().stack || '').slice(stackLinesToSkip));
  return currentStack;
};
const getNewLineIndex = (string, startIndex) => {
  {
    return string.indexOf(NewLine);
  }
};
const getParentStack = error => {
  let parentStack = error.stack || error.data || error.message || '';
  if (parentStack.startsWith('    at')) {
    parentStack = error.message + NewLine + parentStack;
  }
  return parentStack;
};
const MethodNotFound = -32601;
const Custom = -32001;
const setStack = (error, stack) => {
  const descriptor = Object.getOwnPropertyDescriptor(error, 'stack');
  if (descriptor) {
    if (!descriptor.configurable && !descriptor.writable) {
      return;
    }
    if (!descriptor.configurable && descriptor.writable) {
      error.stack = stack;
      return;
    }
  }
  Object.defineProperty(error, 'stack', {
    configurable: true,
    value: stack,
    writable: true
  });
};
const restoreExistingError = (error, currentStack) => {
  if (typeof error.stack === 'string') {
    setStack(error, `${error.stack}${NewLine}${currentStack}`);
  }
  return error;
};
const restoreMethodNotFoundError = (error, currentStack) => {
  const restoredError = new JsonRpcError(error.message);
  Object.assign(restoredError, {
    code: error.code
  });
  const parentStack = getParentStack(error);
  setStack(restoredError, `${parentStack}${NewLine}${currentStack}`);
  return restoredError;
};
const restoreStackFromData = (restoredError, error, currentStack) => {
  if (error.data.stack && error.data.type && error.message) {
    setStack(restoredError, `${error.data.type}: ${error.message}${NewLine}${error.data.stack}${NewLine}${currentStack}`);
    return;
  }
  if (error.data.stack) {
    setStack(restoredError, error.data.stack);
  }
};
const applyDataProperties = (restoredError, error) => {
  restoreStackFromData(restoredError, error, getCurrentStack());
  if (error.data.codeFrame) {
    // @ts-ignore
    restoredError.codeFrame = error.data.codeFrame;
  }
  if (typeof error.data.code === 'string' || typeof error.data.code === 'number') {
    // @ts-ignore
    Object.defineProperty(restoredError, 'code', {
      configurable: true,
      value: error.data.code,
      writable: true
    });
  }
  if (error.data.type) {
    // @ts-ignore
    restoredError.name = error.data.type;
  }
};
const applyDirectProperties = (restoredError, error) => {
  if (error.stack) {
    const lowerStack = restoredError.stack || '';
    const indexNewLine = getNewLineIndex(lowerStack);
    const parentStack = getParentStack(error);
    // @ts-ignore
    setStack(restoredError, `${parentStack}${lowerStack.slice(indexNewLine)}`);
  }
  if (error.codeFrame) {
    // @ts-ignore
    restoredError.codeFrame = error.codeFrame;
  }
};
const restoreMessageError = (error, _currentStack) => {
  const restoredError = constructError(error.message, error.type || error.data?.type, error.name);
  if (typeof error.code === 'string' || typeof error.code === 'number') {
    Object.defineProperty(restoredError, 'code', {
      configurable: true,
      value: error.code,
      writable: true
    });
  }
  if (error.data) {
    applyDataProperties(restoredError, error);
  } else {
    applyDirectProperties(restoredError, error);
  }
  return restoredError;
};
const getFallbackMessage = error => {
  if (error && typeof error.message === 'string' && error.message) {
    return error.message;
  }
  if (error && error.data) {
    return getFallbackMessage(error.data);
  }
  const stringified = String(error);
  if (stringified !== '[object Object]') {
    return stringified;
  }
  try {
    return JSON.stringify(error);
  } catch {
    return stringified;
  }
};
const restoreJsonRpcError = error => {
  const currentStack = getCurrentStack();
  if (error && error instanceof Error) {
    return restoreExistingError(error, currentStack);
  }
  if (error && error.code && error.code === MethodNotFound) {
    return restoreMethodNotFoundError(error, currentStack);
  }
  if (error && error.error) {
    return restoreJsonRpcError(error.error);
  }
  if (error && error.message) {
    return restoreMessageError(error);
  }
  return new Error(`JsonRpc Error: ${getFallbackMessage(error)}`);
};
const unwrapJsonRpcResult = responseMessage => {
  if ('error' in responseMessage) {
    const restoredError = restoreJsonRpcError(responseMessage.error);
    throw restoredError;
  }
  if ('result' in responseMessage) {
    return responseMessage.result;
  }
  throw new JsonRpcError('unexpected response message');
};
const warn = (...args) => {
  console.warn(...args);
};
const resolve = (id, response) => {
  const fn = get(id);
  if (!fn) {
    console.log(response);
    warn(`callback ${id} may already be disposed`);
    return;
  }
  fn(response);
  remove(id);
};
const E_COMMAND_NOT_FOUND = 'E_COMMAND_NOT_FOUND';
const getErrorType = prettyError => {
  if (prettyError && prettyError.type) {
    return prettyError.type;
  }
  if (prettyError && prettyError.constructor && prettyError.constructor.name) {
    return prettyError.constructor.name;
  }
  return undefined;
};
const isAlreadyStack = line => {
  return line.trim().startsWith('at ');
};
const getStack = prettyError => {
  const stackString = prettyError.stack || '';
  const newLineIndex = stackString.indexOf('\n');
  if (newLineIndex !== -1 && !isAlreadyStack(stackString.slice(0, newLineIndex))) {
    return stackString.slice(newLineIndex + 1);
  }
  return stackString;
};
const getErrorProperty = (error, prettyError) => {
  if (error && error.code === E_COMMAND_NOT_FOUND) {
    return {
      code: MethodNotFound,
      data: error.stack,
      message: error.message
    };
  }
  return {
    code: Custom,
    data: {
      code: prettyError.code ?? error?.code,
      codeFrame: prettyError.codeFrame,
      name: prettyError.name ?? error?.name,
      stack: getStack(prettyError),
      type: getErrorType(prettyError)
    },
    message: prettyError.message
  };
};
const create$1$1 = (id, error) => {
  return {
    error,
    id,
    jsonrpc: Two$1
  };
};
const getErrorResponse = (id, error, preparePrettyError, logError) => {
  const prettyError = preparePrettyError(error);
  logError(error, prettyError);
  const errorProperty = getErrorProperty(error, prettyError);
  return create$1$1(id, errorProperty);
};
const create$5 = (message, result) => {
  return {
    id: message.id,
    jsonrpc: Two$1,
    result: result ?? null
  };
};
const getSuccessResponse = (message, result) => {
  const resultProperty = result ?? null;
  return create$5(message, resultProperty);
};
const getErrorResponseSimple = (id, error) => {
  return {
    error: {
      code: Custom,
      data: error instanceof Error ? {
        ...error,
        code: 'code' in error ? error.code : undefined,
        stack: error.stack,
        type: error.name
      } : error,
      // @ts-ignore
      message: error.message
    },
    id,
    jsonrpc: Two$1
  };
};
const getResponse = async (message, ipc, execute, preparePrettyError, logError, requiresSocket) => {
  try {
    const result = requiresSocket(message.method) ? await execute(message.method, ipc, ...message.params) : await execute(message.method, ...message.params);
    return getSuccessResponse(message, result);
  } catch (error) {
    if (ipc.canUseSimpleErrorResponse) {
      return getErrorResponseSimple(message.id, error);
    }
    return getErrorResponse(message.id, error, preparePrettyError, logError);
  }
};
const defaultPreparePrettyError = error => {
  return error;
};
const defaultLogError = () => {
  // ignore
};
const defaultRequiresSocket = () => {
  return false;
};
const defaultResolve = resolve;

// TODO maybe remove this in v6 or v7, only accept options object to simplify the code
const normalizeParams = args => {
  if (args.length === 1) {
    const options = args[0];
    return {
      execute: options.execute,
      ipc: options.ipc,
      logError: options.logError || defaultLogError,
      message: options.message,
      preparePrettyError: options.preparePrettyError || defaultPreparePrettyError,
      requiresSocket: options.requiresSocket || defaultRequiresSocket,
      resolve: options.resolve || defaultResolve
    };
  }
  return {
    execute: args[2],
    ipc: args[0],
    logError: args[5],
    message: args[1],
    preparePrettyError: args[4],
    requiresSocket: args[6],
    resolve: args[3]
  };
};
const handleJsonRpcMessage = async (...args) => {
  const options = normalizeParams(args);
  const {
    execute,
    ipc,
    logError,
    message,
    preparePrettyError,
    requiresSocket,
    resolve
  } = options;
  if ('id' in message) {
    if ('method' in message) {
      const response = await getResponse(message, ipc, execute, preparePrettyError, logError, requiresSocket);
      try {
        ipc.send(response);
      } catch (error) {
        const errorResponse = getErrorResponse(message.id, error, preparePrettyError, logError);
        ipc.send(errorResponse);
      }
      return;
    }
    resolve(message.id, message);
    return;
  }
  if ('method' in message) {
    await getResponse(message, ipc, execute, preparePrettyError, logError, requiresSocket);
    return;
  }
  throw new JsonRpcError('unexpected message');
};

const Two = '2.0';

const create$4 = (method, params) => {
  return {
    jsonrpc: Two,
    method,
    params
  };
};

const create$3 = (id, method, params) => {
  const message = {
    id,
    jsonrpc: Two,
    method,
    params
  };
  return message;
};

let id = 0;
const create$2 = () => {
  return ++id;
};

const registerPromise = map => {
  const id = create$2();
  const {
    promise,
    resolve
  } = Promise.withResolvers();
  map[id] = resolve;
  return {
    id,
    promise
  };
};

const invokeHelper = async (callbacks, ipc, method, params, useSendAndTransfer) => {
  const {
    id,
    promise
  } = registerPromise(callbacks);
  const message = create$3(id, method, params);
  if (useSendAndTransfer && ipc.sendAndTransfer) {
    ipc.sendAndTransfer(message);
  } else {
    ipc.send(message);
  }
  const responseMessage = await promise;
  return unwrapJsonRpcResult(responseMessage);
};
const createRpc = ipc => {
  const callbacks = Object.create(null);
  ipc._resolve = (id, response) => {
    const fn = callbacks[id];
    if (!fn) {
      console.warn(`callback ${id} may already be disposed`);
      return;
    }
    fn(response);
    delete callbacks[id];
  };
  const rpc = {
    async dispose() {
      await ipc?.dispose();
    },
    invoke(method, ...params) {
      return invokeHelper(callbacks, ipc, method, params, false);
    },
    invokeAndTransfer(method, ...params) {
      return invokeHelper(callbacks, ipc, method, params, true);
    },
    // @ts-ignore
    ipc,
    /**
     * @deprecated
     */
    send(method, ...params) {
      const message = create$4(method, params);
      ipc.send(message);
    }
  };
  return rpc;
};

const requiresSocket = () => {
  return false;
};
const preparePrettyError = error => {
  return error;
};
const logError = () => {
  // handled by renderer worker
};
const handleMessage = event => {
  if (event.data === 'ready') {
    return Promise.resolve();
  }
  const actualRequiresSocket = event?.target?.requiresSocket || requiresSocket;
  const actualExecute = event?.target?.execute || execute;
  return handleJsonRpcMessage(event.target, event.data, actualExecute, event.target._resolve, preparePrettyError, logError, actualRequiresSocket);
};

const handleIpc = ipc => {
  if ('addEventListener' in ipc) {
    ipc.addEventListener('message', handleMessage);
  } else if ('on' in ipc) {
    // deprecated
    ipc.on('message', handleMessage);
  }
};

const listen$1 = async (module, options) => {
  const rawIpc = await module.listen(options);
  if (module.signal) {
    module.signal(rawIpc);
  }
  const ipc = module.wrap(rawIpc);
  return ipc;
};

const create$1 = async ({
  commandMap,
  messagePort
}) => {
  // TODO create a commandMap per rpc instance
  register(commandMap);
  const ipc = await listen$1(IpcChildWithMessagePort$1, {
    port: messagePort
  });
  handleIpc(ipc);
  const rpc = createRpc(ipc);
  return rpc;
};

const create = async ({
  commandMap
}) => {
  // TODO create a commandMap per rpc instance
  register(commandMap);
  const ipc = await listen$1(IpcChildWithModuleWorker$1);
  handleIpc(ipc);
  const rpc = createRpc(ipc);
  return rpc;
};

const getCache = async (cacheName, bucketName, bucketOptions) => {
  if (bucketName) {
    if (typeof navigator === 'undefined') {
      throw new Error('Storage Buckets are not available in this context');
    }
    const {
      storageBuckets
    } = navigator;
    if (!storageBuckets) {
      throw new Error('Storage Buckets are not available in this context');
    }
    const bucket = await storageBuckets.open(bucketName, bucketOptions);
    return bucket.caches.open(cacheName);
  }
  if (typeof caches === 'undefined') {
    throw new Error('Cache Storage is not available in this context');
  }
  return caches.open(cacheName);
};
const getCacheStorageItem = async (request, cacheName = 'lvce-cache', bucketName = '', bucketOptions = {}) => {
  const cache = await getCache(cacheName, bucketName, bucketOptions);
  const response = await cache.match(request);
  if (!response) {
    return null;
  }
  return {
    body: await response.arrayBuffer(),
    headers: Object.fromEntries(response.headers.entries()),
    status: response.status,
    statusText: response.statusText
  };
};
const setCacheStorageItem = async (request, value, cacheName = 'lvce-cache', headers = {}, bucketName = '', bucketOptions = {}) => {
  try {
    const cache = await getCache(cacheName, bucketName, bucketOptions);
    const response = new Response(value, {
      headers: new Headers(headers)
    });
    await cache.put(request, response);
    return {
      success: true
    };
  } catch (error) {
    return {
      errorCode: 'CACHE_STORAGE_WRITE_FAILED',
      errorMessage: error instanceof Error ? error.message : String(error),
      success: false
    };
  }
};
const removeCacheStorageItem = async (request, cacheName = 'lvce-cache', bucketName = '', bucketOptions = {}) => {
  const cache = await getCache(cacheName, bucketName, bucketOptions);
  return cache.delete(request);
};

const instanceOfAny = (object, constructors) => constructors.some(c => object instanceof c);
let idbProxyableTypes;
let cursorAdvanceMethods;
// This is a function to prevent it throwing up in node environments.
function getIdbProxyableTypes() {
  return idbProxyableTypes || (idbProxyableTypes = [IDBDatabase, IDBObjectStore, IDBIndex, IDBCursor, IDBTransaction]);
}
// This is a function to prevent it throwing up in node environments.
function getCursorAdvanceMethods() {
  return cursorAdvanceMethods || (cursorAdvanceMethods = [IDBCursor.prototype.advance, IDBCursor.prototype.continue, IDBCursor.prototype.continuePrimaryKey]);
}
const transactionDoneMap = new WeakMap();
const transformCache = new WeakMap();
const reverseTransformCache = new WeakMap();
function promisifyRequest(request) {
  const promise = new Promise((resolve, reject) => {
    const unlisten = () => {
      request.removeEventListener('success', success);
      request.removeEventListener('error', error);
    };
    const success = () => {
      resolve(wrap(request.result));
      unlisten();
    };
    const error = () => {
      reject(request.error);
      unlisten();
    };
    request.addEventListener('success', success);
    request.addEventListener('error', error);
  });
  // This mapping exists in reverseTransformCache but doesn't exist in transformCache. This
  // is because we create many promises from a single IDBRequest.
  reverseTransformCache.set(promise, request);
  return promise;
}
function cacheDonePromiseForTransaction(tx) {
  // Early bail if we've already created a done promise for this transaction.
  if (transactionDoneMap.has(tx)) return;
  const done = new Promise((resolve, reject) => {
    const unlisten = () => {
      tx.removeEventListener('complete', complete);
      tx.removeEventListener('error', error);
      tx.removeEventListener('abort', error);
    };
    const complete = () => {
      resolve();
      unlisten();
    };
    const error = () => {
      reject(tx.error || new DOMException('AbortError', 'AbortError'));
      unlisten();
    };
    tx.addEventListener('complete', complete);
    tx.addEventListener('error', error);
    tx.addEventListener('abort', error);
  });
  // Cache it for later retrieval.
  transactionDoneMap.set(tx, done);
}
let idbProxyTraps = {
  get(target, prop, receiver) {
    if (target instanceof IDBTransaction) {
      // Special handling for transaction.done.
      if (prop === 'done') return transactionDoneMap.get(target);
      // Make tx.store return the only store in the transaction, or undefined if there are many.
      if (prop === 'store') {
        return receiver.objectStoreNames[1] ? undefined : receiver.objectStore(receiver.objectStoreNames[0]);
      }
    }
    // Else transform whatever we get back.
    return wrap(target[prop]);
  },
  set(target, prop, value) {
    target[prop] = value;
    return true;
  },
  has(target, prop) {
    if (target instanceof IDBTransaction && (prop === 'done' || prop === 'store')) {
      return true;
    }
    return prop in target;
  }
};
function replaceTraps(callback) {
  idbProxyTraps = callback(idbProxyTraps);
}
function wrapFunction(func) {
  // Due to expected object equality (which is enforced by the caching in `wrap`), we
  // only create one new func per func.
  // Cursor methods are special, as the behaviour is a little more different to standard IDB. In
  // IDB, you advance the cursor and wait for a new 'success' on the IDBRequest that gave you the
  // cursor. It's kinda like a promise that can resolve with many values. That doesn't make sense
  // with real promises, so each advance methods returns a new promise for the cursor object, or
  // undefined if the end of the cursor has been reached.
  if (getCursorAdvanceMethods().includes(func)) {
    return function (...args) {
      // Calling the original function with the proxy as 'this' causes ILLEGAL INVOCATION, so we use
      // the original object.
      func.apply(unwrap(this), args);
      return wrap(this.request);
    };
  }
  return function (...args) {
    // Calling the original function with the proxy as 'this' causes ILLEGAL INVOCATION, so we use
    // the original object.
    return wrap(func.apply(unwrap(this), args));
  };
}
function transformCachableValue(value) {
  if (typeof value === 'function') return wrapFunction(value);
  // This doesn't return, it just creates a 'done' promise for the transaction,
  // which is later returned for transaction.done (see idbObjectHandler).
  if (value instanceof IDBTransaction) cacheDonePromiseForTransaction(value);
  if (instanceOfAny(value, getIdbProxyableTypes())) return new Proxy(value, idbProxyTraps);
  // Return the same value back if we're not going to transform it.
  return value;
}
function wrap(value) {
  // We sometimes generate multiple promises from a single IDBRequest (eg when cursoring), because
  // IDB is weird and a single IDBRequest can yield many responses, so these can't be cached.
  if (value instanceof IDBRequest) return promisifyRequest(value);
  // If we've already transformed this value before, reuse the transformed value.
  // This is faster, but it also provides object equality.
  if (transformCache.has(value)) return transformCache.get(value);
  const newValue = transformCachableValue(value);
  // Not all types are transformed.
  // These may be primitive types, so they can't be WeakMap keys.
  if (newValue !== value) {
    transformCache.set(value, newValue);
    reverseTransformCache.set(newValue, value);
  }
  return newValue;
}
const unwrap = value => reverseTransformCache.get(value);

/**
 * Open a database.
 *
 * @param name Name of the database.
 * @param version Schema version.
 * @param callbacks Additional callbacks.
 */
function openDB(name, version, {
  blocked,
  upgrade,
  blocking,
  terminated
} = {}) {
  const request = indexedDB.open(name, version);
  const openPromise = wrap(request);
  if (upgrade) {
    request.addEventListener('upgradeneeded', event => {
      upgrade(wrap(request.result), event.oldVersion, event.newVersion, wrap(request.transaction), event);
    });
  }
  if (blocked) {
    request.addEventListener('blocked', event => blocked(
    // Casting due to https://github.com/microsoft/TypeScript-DOM-lib-generator/pull/1405
    event.oldVersion, event.newVersion, event));
  }
  openPromise.then(db => {
    if (terminated) db.addEventListener('close', () => terminated());
    if (blocking) {
      db.addEventListener('versionchange', event => blocking(event.oldVersion, event.newVersion, event));
    }
  }).catch(() => {});
  return openPromise;
}
const readMethods = ['get', 'getKey', 'getAll', 'getAllKeys', 'count'];
const writeMethods = ['put', 'add', 'delete', 'clear'];
const cachedMethods = new Map();
function getMethod(target, prop) {
  if (!(target instanceof IDBDatabase && !(prop in target) && typeof prop === 'string')) {
    return;
  }
  if (cachedMethods.get(prop)) return cachedMethods.get(prop);
  const targetFuncName = prop.replace(/FromIndex$/, '');
  const useIndex = prop !== targetFuncName;
  const isWrite = writeMethods.includes(targetFuncName);
  if (
  // Bail if the target doesn't exist on the target. Eg, getAll isn't in Edge.
  !(targetFuncName in (useIndex ? IDBIndex : IDBObjectStore).prototype) || !(isWrite || readMethods.includes(targetFuncName))) {
    return;
  }
  const method = async function (storeName, ...args) {
    // isWrite ? 'readwrite' : undefined gzipps better, but fails in Edge :(
    const tx = this.transaction(storeName, isWrite ? 'readwrite' : 'readonly');
    let target = tx.store;
    if (useIndex) target = target.index(args.shift());
    // Must reject if op rejects.
    // If it's a write operation, must reject if tx.done rejects.
    // Must reject with op rejection first.
    // Must resolve with op value.
    // Must handle both promises (no unhandled rejections)
    return (await Promise.all([target[targetFuncName](...args), isWrite && tx.done]))[0];
  };
  cachedMethods.set(prop, method);
  return method;
}
replaceTraps(oldTraps => ({
  ...oldTraps,
  get: (target, prop, receiver) => getMethod(target, prop) || oldTraps.get(target, prop, receiver),
  has: (target, prop) => !!getMethod(target, prop) || oldTraps.has(target, prop)
}));
const advanceMethodProps = ['continue', 'continuePrimaryKey', 'advance'];
const methodMap = {};
const advanceResults = new WeakMap();
const ittrProxiedCursorToOriginalProxy = new WeakMap();
const cursorIteratorTraps = {
  get(target, prop) {
    if (!advanceMethodProps.includes(prop)) return target[prop];
    let cachedFunc = methodMap[prop];
    if (!cachedFunc) {
      cachedFunc = methodMap[prop] = function (...args) {
        advanceResults.set(this, ittrProxiedCursorToOriginalProxy.get(this)[prop](...args));
      };
    }
    return cachedFunc;
  }
};
async function* iterate(...args) {
  // tslint:disable-next-line:no-this-assignment
  let cursor = this;
  if (!(cursor instanceof IDBCursor)) {
    cursor = await cursor.openCursor(...args);
  }
  if (!cursor) return;
  cursor = cursor;
  const proxiedCursor = new Proxy(cursor, cursorIteratorTraps);
  ittrProxiedCursorToOriginalProxy.set(proxiedCursor, cursor);
  // Map this double-proxy back to the original, so other cursor methods work.
  reverseTransformCache.set(proxiedCursor, unwrap(cursor));
  while (cursor) {
    yield proxiedCursor;
    // If one of the advancing methods was not called, call continue().
    cursor = await (advanceResults.get(proxiedCursor) || cursor.continue());
    advanceResults.delete(proxiedCursor);
  }
}
function isIteratorProp(target, prop) {
  return prop === Symbol.asyncIterator && instanceOfAny(target, [IDBIndex, IDBObjectStore, IDBCursor]) || prop === 'iterate' && instanceOfAny(target, [IDBIndex, IDBObjectStore]);
}
replaceTraps(oldTraps => ({
  ...oldTraps,
  get(target, prop, receiver) {
    if (isIteratorProp(target, prop)) return iterate;
    return oldTraps.get(target, prop, receiver);
  },
  has(target, prop) {
    return isIteratorProp(target, prop) || oldTraps.has(target, prop);
  }
}));

const cloneDatabaseKey = key => structuredClone(key);
const closeDatabaseWhenOpened = async opening => {
  try {
    const openedDatabase = await opening;
    openedDatabase.close();
  } catch {
    // The open request can also fail after reporting that it was blocked.
  }
};
const openDatabase = async name => {
  if (typeof indexedDB === 'undefined') {
    throw new Error('IndexedDB is not available in this context');
  }
  let database;
  const {
    promise: blocked,
    reject: rejectBlocked
  } = Promise.withResolvers();
  const opening = openDB(name, 1, {
    blocked() {
      rejectBlocked(new Error(`Opening IndexedDB database "${name}" was blocked`));
    },
    blocking() {
      database?.close();
    },
    upgrade(database) {
      if (!database.objectStoreNames.contains('file-handles')) {
        database.createObjectStore('file-handles');
      }
    }
  });
  try {
    const openedDatabase = await Promise.race([opening, blocked]);
    database = openedDatabase;
    return openedDatabase;
  } catch (error) {
    void closeDatabaseWhenOpened(opening);
    throw error;
  }
};
const addIndexedDbFileHandle = async (key, handle, databaseName = 'lvce-cache-worker') => {
  const database = await openDatabase(databaseName);
  const transaction = database.transaction('file-handles', 'readwrite');
  try {
    await transaction.store.put(handle, cloneDatabaseKey(key));
    await transaction.done;
  } catch (error) {
    try {
      transaction.abort();
    } catch {
      // The transaction may already have completed or aborted.
    }
    try {
      await transaction.done;
    } catch {
      // The transaction has already aborted.
    }
    throw error;
  } finally {
    database.close();
  }
};
const getIndexedDbFileHandle = async (key, databaseName = 'lvce-cache-worker') => {
  const database = await openDatabase(databaseName);
  const transaction = database.transaction('file-handles', 'readonly');
  try {
    const value = await transaction.store.get(cloneDatabaseKey(key));
    await transaction.done;
    return value;
  } catch (error) {
    try {
      transaction.abort();
    } catch {
      // The transaction may already have completed or aborted.
    }
    try {
      await transaction.done;
    } catch {
      // The transaction has already aborted.
    }
    throw error;
  } finally {
    database.close();
  }
};
const removeIndexedDbFileHandle = async (key, databaseName = 'lvce-cache-worker') => {
  const database = await openDatabase(databaseName);
  const transaction = database.transaction('file-handles', 'readwrite');
  try {
    await transaction.store.delete(cloneDatabaseKey(key));
    await transaction.done;
  } catch (error) {
    try {
      transaction.abort();
    } catch {
      // The transaction may already have completed or aborted.
    }
    try {
      await transaction.done;
    } catch {
      // The transaction has already aborted.
    }
    throw error;
  } finally {
    database.close();
  }
};

const getRoot = async () => {
  if (typeof navigator === 'undefined') {
    throw new TypeError('Origin Private File System is not available in this context');
  }
  const {
    storage
  } = navigator;
  if (typeof storage.getDirectory !== 'function') {
    throw new TypeError('Origin Private File System is not available in this context');
  }
  return storage.getDirectory();
};
const validateName = name => {
  if (typeof name !== 'string' || name.length === 0 || name === '.' || name === '..' || /[/\\]/.test(name)) {
    throw new TypeError('OPFS filename must be a non-empty single path component');
  }
};

// Keep extension caches separate from the root-level OPFS RPC scratch files.
// The returned handle is cloneable, not transferable. The receiving dedicated
// worker owns its access handle and must close it when finished. This worker
// deliberately never opens an access handle or chooses an unsafe locking mode.
const getCacheFileHandle = async (namespace, name) => {
  for (const component of [namespace, name]) {
    if (typeof component !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(component)) {
      throw new TypeError('OPFS cache namespace and name must be 1–80 lowercase letters, digits, or hyphens, starting with a letter or digit');
    }
  }
  const root = await getRoot();
  const caches = await root.getDirectoryHandle('lvce-extension-caches', {
    create: true
  });
  const directory = await caches.getDirectoryHandle(namespace, {
    create: true
  });
  return directory.getFileHandle(name, {
    create: true
  });
};
const readFile = async name => {
  validateName(name);
  const root = await getRoot();
  const handle = await root.getFileHandle(name);
  const file = await handle.getFile();
  return file.text();
};
const writeFile = async (name, content) => {
  validateName(name);
  const root = await getRoot();
  const handle = await root.getFileHandle(name, {
    create: true
  });
  const writable = await handle.createWritable();
  try {
    await writable.write(content);
  } catch (error) {
    await writable.abort();
    throw error;
  }
  await writable.close();
};
const removeFile = async name => {
  validateName(name);
  const root = await getRoot();
  await root.removeEntry(name);
};

const handleMessagePort$1 = messagePort => handleMessagePort(messagePort);
const handleExtensionMessagePort$1 = (messagePort, extensionId) => handleExtensionMessagePort(messagePort, extensionId);
const initialize$1 = (type, messagePort) => initialize(type, messagePort);
const commandMap = {
  'Cache.getCacheStorageItem': getCacheStorageItem,
  'Cache.removeCacheStorageItem': removeCacheStorageItem,
  'Cache.setCacheStorageItem': setCacheStorageItem,
  'CacheWorker.handleExtensionMessagePort': handleExtensionMessagePort$1,
  'CacheWorker.handleMessagePort': handleMessagePort$1,
  'IndexedDb.addIndexedDbFileHandle': addIndexedDbFileHandle,
  'IndexedDb.getIndexedDbFileHandle': getIndexedDbFileHandle,
  'IndexedDb.removeIndexedDbFileHandle': removeIndexedDbFileHandle,
  initialize: initialize$1,
  'Opfs.getCacheFileHandle': getCacheFileHandle,
  'Opfs.readFile': readFile,
  'Opfs.removeFile': removeFile,
  'Opfs.writeFile': writeFile
};

const listen = async () => {
  await create({
    commandMap: commandMap
  });
};
const handleMessagePort = async messagePort => {
  await create$1({
    commandMap: commandMap,
    messagePort
  });
};
const handleExtensionMessagePort = async (messagePort, extensionId) => {
  if (typeof extensionId !== 'string' || extensionId.length === 0) {
    throw new TypeError('extensionId must be a non-empty string');
  }
  const cacheName = `lvce-extension-${extensionId}`;
  const extensionCommands = new Map([['ExtensionsCache.getCacheStorageItem', key => getCacheStorageItem(key, cacheName)], ['ExtensionsCache.removeCacheStorageItem', key => removeCacheStorageItem(key, cacheName)], ['ExtensionsCache.setCacheStorageItem', (key, value, headers = {}) => setCacheStorageItem(key, value, cacheName, headers)]]);
  const rpc = await create$1({
    commandMap: {},
    messagePort
  });
  // MessagePortRpcClient registers command handlers process-wide; bind each
  // extension's namespace to this port so multiple extensions cannot replace it.
  rpc.ipc.execute = async (command, ...args) => {
    const handler = extensionCommands.get(command);
    if (!handler) {
      throw new Error(`Unsupported extension cache command: ${command}`);
    }
    return handler(...args);
  };
  messagePort.addEventListener('close', () => {
    void rpc.dispose().catch(() => {});
  }, {
    once: true
  });
};
const initialize = async (type, messagePort) => {
  if (type !== 'message-port') {
    throw new Error(`unsupported initialize type ${type}`);
  }
  await handleMessagePort(messagePort);
};

await listen();
