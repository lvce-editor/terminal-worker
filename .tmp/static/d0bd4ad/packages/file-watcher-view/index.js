const normalizeLine = line => {
  if (line.startsWith('Error: ')) {
    return line.slice('Error: '.length);
  }
  if (line.startsWith('VError: ')) {
    return line.slice('VError: '.length);
  }
  return line;
};
const getCombinedMessage = (error, message) => {
  const stringifiedError = normalizeLine(`${error}`);
  if (message) {
    return `${message}: ${stringifiedError}`;
  }
  return stringifiedError;
};
const NewLine$2 = '\n';
const getNewLineIndex$1 = (string, startIndex = undefined) => {
  return string.indexOf(NewLine$2, startIndex);
};
const mergeStacks = (parent, child) => {
  if (!child) {
    return parent;
  }
  const parentNewLineIndex = getNewLineIndex$1(parent);
  const childNewLineIndex = getNewLineIndex$1(child);
  if (childNewLineIndex === -1) {
    return parent;
  }
  const parentFirstLine = parent.slice(0, parentNewLineIndex);
  const childRest = child.slice(childNewLineIndex);
  const childFirstLine = normalizeLine(child.slice(0, childNewLineIndex));
  if (parentFirstLine.includes(childFirstLine)) {
    return parentFirstLine + childRest;
  }
  return child;
};
class VError extends Error {
  constructor(error, message) {
    const combinedMessage = getCombinedMessage(error, message);
    super(combinedMessage);
    this.name = 'VError';
    if (error instanceof Error) {
      this.stack = mergeStacks(this.stack, error.stack);
    }
    if (error.codeFrame) {
      // @ts-ignore
      this.codeFrame = error.codeFrame;
    }
    if (error.code) {
      // @ts-ignore
      this.code = error.code;
    }
  }
}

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
const E_INCOMPATIBLE_NATIVE_MODULE = 'E_INCOMPATIBLE_NATIVE_MODULE';
const E_MODULES_NOT_SUPPORTED_IN_ELECTRON = 'E_MODULES_NOT_SUPPORTED_IN_ELECTRON';
const ERR_MODULE_NOT_FOUND = 'ERR_MODULE_NOT_FOUND';
const NewLine$1 = '\n';
const joinLines$1 = lines => {
  return lines.join(NewLine$1);
};
const RE_AT = /^\s+at/;
const RE_AT_PROMISE_INDEX = /^\s*at async Promise.all \(index \d+\)$/;
const isNormalStackLine = line => {
  return RE_AT.test(line) && !RE_AT_PROMISE_INDEX.test(line);
};
const getDetails = lines => {
  const index = lines.findIndex(isNormalStackLine);
  if (index === -1) {
    return {
      actualMessage: joinLines$1(lines),
      rest: []
    };
  }
  let lastIndex = index - 1;
  while (++lastIndex < lines.length) {
    if (!isNormalStackLine(lines[lastIndex])) {
      break;
    }
  }
  return {
    actualMessage: lines[index - 1],
    rest: lines.slice(index, lastIndex)
  };
};
const splitLines$1 = lines => {
  return lines.split(NewLine$1);
};
const RE_MESSAGE_CODE_BLOCK_START = /^Error: The module '.*'$/;
const RE_MESSAGE_CODE_BLOCK_END = /^\s* at/;
const isMessageCodeBlockStartIndex = line => {
  return RE_MESSAGE_CODE_BLOCK_START.test(line);
};
const isMessageCodeBlockEndIndex = line => {
  return RE_MESSAGE_CODE_BLOCK_END.test(line);
};
const getMessageCodeBlock = stderr => {
  const lines = splitLines$1(stderr);
  const startIndex = lines.findIndex(isMessageCodeBlockStartIndex);
  const endIndex = startIndex + lines.slice(startIndex).findIndex(isMessageCodeBlockEndIndex, startIndex);
  const relevantLines = lines.slice(startIndex, endIndex);
  const relevantMessage = relevantLines.join(' ').slice('Error: '.length);
  return relevantMessage;
};
const isModuleNotFoundMessage = line => {
  return line.includes('[ERR_MODULE_NOT_FOUND]');
};
const getModuleNotFoundError = stderr => {
  const lines = splitLines$1(stderr);
  const messageIndex = lines.findIndex(isModuleNotFoundMessage);
  const message = lines[messageIndex];
  return {
    code: ERR_MODULE_NOT_FOUND,
    message
  };
};
const isModuleNotFoundError = stderr => {
  if (!stderr) {
    return false;
  }
  return stderr.includes('ERR_MODULE_NOT_FOUND');
};
const isModulesSyntaxError = stderr => {
  if (!stderr) {
    return false;
  }
  return stderr.includes('SyntaxError: Cannot use import statement outside a module');
};
const RE_NATIVE_MODULE_ERROR = /^innerError Error: Cannot find module '.*.node'/;
const RE_NATIVE_MODULE_ERROR_2 = /was compiled against a different Node.js version/;
const isUnhelpfulNativeModuleError = stderr => {
  return RE_NATIVE_MODULE_ERROR.test(stderr) && RE_NATIVE_MODULE_ERROR_2.test(stderr);
};
const getNativeModuleErrorMessage = stderr => {
  const message = getMessageCodeBlock(stderr);
  return {
    code: E_INCOMPATIBLE_NATIVE_MODULE,
    message: `Incompatible native node module: ${message}`
  };
};
const getModuleSyntaxError = () => {
  return {
    code: E_MODULES_NOT_SUPPORTED_IN_ELECTRON,
    message: `ES Modules are not supported in electron`
  };
};
const getHelpfulChildProcessError = (stdout, stderr) => {
  if (isUnhelpfulNativeModuleError(stderr)) {
    return getNativeModuleErrorMessage(stderr);
  }
  if (isModulesSyntaxError(stderr)) {
    return getModuleSyntaxError();
  }
  if (isModuleNotFoundError(stderr)) {
    return getModuleNotFoundError(stderr);
  }
  const lines = splitLines$1(stderr);
  const {
    actualMessage,
    rest
  } = getDetails(lines);
  return {
    code: '',
    message: actualMessage,
    stack: rest
  };
};
class IpcError extends VError {
  // @ts-ignore
  constructor(betterMessage, stdout = '', stderr = '') {
    if (stdout || stderr) {
      // @ts-ignore
      const {
        code,
        message,
        stack
      } = getHelpfulChildProcessError(stdout, stderr);
      const cause = new Error(message);
      // @ts-ignore
      cause.code = code;
      if (stack) {
        Object.defineProperty(cause, 'stack', {
          configurable: true,
          enumerable: false,
          value: stack,
          writable: true
        });
      }
      super(cause, betterMessage);
    } else {
      super(betterMessage);
    }
    // @ts-ignore
    this.name = 'IpcError';
    // @ts-ignore
    this.stdout = stdout;
    // @ts-ignore
    this.stderr = stderr;
  }
}
const readyMessage = 'ready';
const getData$2 = event => {
  return event.data;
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
const waitForFirstMessage = async port => {
  const {
    promise,
    resolve
  } = Promise.withResolvers();
  port.addEventListener('message', resolve, {
    once: true
  });
  const event = await promise;
  // @ts-ignore
  return event.data;
};
const listen$6 = async () => {
  const parentIpcRaw = listen$7();
  signal$8(parentIpcRaw);
  const parentIpc = wrap$f(parentIpcRaw);
  const firstMessage = await waitForFirstMessage(parentIpc);
  if (firstMessage.method !== 'initialize') {
    throw new IpcError('unexpected first message');
  }
  const type = firstMessage.params[0];
  if (type === 'message-port') {
    parentIpc.send({
      id: firstMessage.id,
      jsonrpc: '2.0',
      result: null
    });
    parentIpc.dispose();
    const port = firstMessage.params[1];
    return port;
  }
  return globalThis;
};
class IpcChildWithModuleWorkerAndMessagePort extends Ipc {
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
    if (this._rawIpc.close) {
      this._rawIpc.close();
    }
  }
  onClose(callback) {
    // ignore
  }
  onMessage(callback) {
    this._rawIpc.addEventListener('message', callback);
    this._rawIpc.start();
  }
}
const wrap$e = port => {
  return new IpcChildWithModuleWorkerAndMessagePort(port);
};
const IpcChildWithModuleWorkerAndMessagePort$1 = {
  __proto__: null,
  listen: listen$6,
  wrap: wrap$e
};
const Error$3 = 1;
const Open = 2;
const Close = 3;
const addListener = (emitter, type, callback) => {
  if ('addEventListener' in emitter) {
    emitter.addEventListener(type, callback);
  } else {
    emitter.on(type, callback);
  }
};
const removeListener = (emitter, type, callback) => {
  if ('removeEventListener' in emitter) {
    emitter.removeEventListener(type, callback);
  } else {
    emitter.off(type, callback);
  }
};
const getFirstEvent = (eventEmitter, eventMap) => {
  const {
    promise,
    resolve
  } = Promise.withResolvers();
  const listenerMap = Object.create(null);
  const cleanup = value => {
    for (const event of Object.keys(eventMap)) {
      removeListener(eventEmitter, event, listenerMap[event]);
    }
    resolve(value);
  };
  for (const [event, type] of Object.entries(eventMap)) {
    const listener = event => {
      cleanup({
        event,
        type
      });
    };
    addListener(eventEmitter, event, listener);
    listenerMap[event] = listener;
  }
  return promise;
};
const Message$1 = 3;
const create$5$1 = async ({
  isMessagePortOpen,
  messagePort
}) => {
  if (!isMessagePort(messagePort)) {
    throw new IpcError('port must be of type MessagePort');
  }
  if (isMessagePortOpen) {
    return messagePort;
  }
  const eventPromise = getFirstEvent(messagePort, {
    message: Message$1
  });
  messagePort.start();
  const {
    event,
    type
  } = await eventPromise;
  if (type !== Message$1) {
    throw new IpcError('Failed to wait for ipc message');
  }
  if (event.data !== readyMessage) {
    throw new IpcError('unexpected first message');
  }
  return messagePort;
};
const signal$1 = messagePort => {
  messagePort.start();
};
class IpcParentWithMessagePort extends Ipc {
  getData = getData$2;
  send(message) {
    this._rawIpc.postMessage(message);
  }
  sendAndTransfer(message) {
    const transfer = getTransferrables(message);
    this._rawIpc.postMessage(message, transfer);
  }
  dispose() {
    this._rawIpc.close();
  }
  onMessage(callback) {
    this._rawIpc.addEventListener('message', callback);
  }
  onClose(callback) {}
}
const wrap$5 = messagePort => {
  return new IpcParentWithMessagePort(messagePort);
};
const IpcParentWithMessagePort$1 = {
  __proto__: null,
  create: create$5$1,
  signal: signal$1,
  wrap: wrap$5
};
const stringifyCompact = value => {
  return JSON.stringify(value);
};
const parse = content => {
  if (content === 'undefined') {
    return null;
  }
  try {
    return JSON.parse(content);
  } catch (error) {
    throw new VError(error, 'failed to parse json');
  }
};
const waitForWebSocketToBeOpen = webSocket => {
  return getFirstEvent(webSocket, {
    close: Close,
    error: Error$3,
    open: Open
  });
};
const create$e = async ({
  webSocket
}) => {
  const firstWebSocketEvent = await waitForWebSocketToBeOpen(webSocket);
  if (firstWebSocketEvent.type === Error$3) {
    throw new IpcError(`WebSocket connection error`);
  }
  if (firstWebSocketEvent.type === Close) {
    throw new IpcError('Websocket connection was immediately closed');
  }
  return webSocket;
};
class IpcParentWithWebSocket extends Ipc {
  getData(event) {
    return parse(event.data);
  }
  send(message) {
    this._rawIpc.send(stringifyCompact(message));
  }
  sendAndTransfer(message) {
    throw new Error('sendAndTransfer not supported');
  }
  dispose() {
    this._rawIpc.close();
  }
  onClose(callback) {
    this._rawIpc.addEventListener('close', callback);
  }
  onMessage(callback) {
    this._rawIpc.addEventListener('message', callback);
  }
}
const wrap = webSocket => {
  return new IpcParentWithWebSocket(webSocket);
};
const IpcParentWithWebSocket$1 = {
  __proto__: null,
  create: create$e,
  wrap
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
const get$2 = id => {
  return callbacks[id];
};
const remove$1 = id => {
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
  if (error.data.code) {
    // @ts-ignore
    restoredError.code = error.data.code;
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
  const restoredError = constructError(error.message, error.type, error.name);
  if (error.data) {
    applyDataProperties(restoredError, error);
  } else {
    applyDirectProperties(restoredError, error);
  }
  return restoredError;
};
const restoreJsonRpcError = error => {
  const currentStack = getCurrentStack();
  if (error && error instanceof Error) {
    return restoreExistingError(error, currentStack);
  }
  if (error && error.code && error.code === MethodNotFound) {
    return restoreMethodNotFoundError(error, currentStack);
  }
  if (error && error.message) {
    return restoreMessageError(error);
  }
  if (typeof error === 'string') {
    return new Error(`JsonRpc Error: ${error}`);
  }
  return new Error(`JsonRpc Error: ${error}`);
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
  const fn = get$2(id);
  if (!fn) {
    console.log(response);
    warn(`callback ${id} may already be disposed`);
    return;
  }
  fn(response);
  remove$1(id);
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
      code: prettyError.code,
      codeFrame: prettyError.codeFrame,
      name: prettyError.name,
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
const create$d = (message, result) => {
  return {
    id: message.id,
    jsonrpc: Two$1,
    result: result ?? null
  };
};
const getSuccessResponse = (message, result) => {
  const resultProperty = result ?? null;
  return create$d(message, resultProperty);
};
const getErrorResponseSimple = (id, error) => {
  return {
    error: {
      code: Custom,
      data: error,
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

const create$c = (method, params) => {
  return {
    jsonrpc: Two,
    method,
    params
  };
};

const create$b = (id, method, params) => {
  const message = {
    id,
    jsonrpc: Two,
    method,
    params
  };
  return message;
};

let id = 0;
const create$a = () => {
  return ++id;
};

const registerPromise = map => {
  const id = create$a();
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
  const message = create$b(id, method, params);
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
      const message = create$c(method, params);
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

const createSharedLazyRpc = factory => {
  let rpcPromise;
  const getOrCreate = () => {
    if (!rpcPromise) {
      rpcPromise = factory();
    }
    return rpcPromise;
  };
  return {
    async dispose() {
      const rpc = await getOrCreate();
      await rpc.dispose();
    },
    async invoke(method, ...params) {
      const rpc = await getOrCreate();
      return rpc.invoke(method, ...params);
    },
    async invokeAndTransfer(method, ...params) {
      const rpc = await getOrCreate();
      return rpc.invokeAndTransfer(method, ...params);
    },
    async send(method, ...params) {
      const rpc = await getOrCreate();
      rpc.send(method, ...params);
    }
  };
};

const create$9 = async ({
  commandMap,
  isMessagePortOpen = true,
  messagePort
}) => {
  // TODO create a commandMap per rpc instance
  register(commandMap);
  const rawIpc = await IpcParentWithMessagePort$1.create({
    isMessagePortOpen,
    messagePort
  });
  const ipc = IpcParentWithMessagePort$1.wrap(rawIpc);
  handleIpc(ipc);
  const rpc = createRpc(ipc);
  messagePort.start();
  return rpc;
};

const create$8 = async ({
  commandMap,
  isMessagePortOpen,
  send
}) => {
  const {
    port1,
    port2
  } = new MessageChannel();
  await send(port1);
  return create$9({
    commandMap,
    isMessagePortOpen,
    messagePort: port2
  });
};

const create$7 = async ({
  commandMap,
  isMessagePortOpen,
  send
}) => {
  return createSharedLazyRpc(() => {
    return create$8({
      commandMap,
      isMessagePortOpen,
      send
    });
  });
};

const Https = 'https:';
const Ws = 'ws:';
const Wss = 'wss:';

const getWebSocketProtocol = locationProtocol => {
  return locationProtocol === Https ? Wss : Ws;
};

const getWebSocketUrl = (type, host, locationProtocol) => {
  const wsProtocol = getWebSocketProtocol(locationProtocol);
  return `${wsProtocol}//${host}/websocket/${type}`;
};

const getHost = () => {
  return location.host;
};
const getProtocol = () => {
  return location.protocol;
};

const create$6 = async ({
  commandMap,
  webSocket
}) => {
  // TODO create a commandMap per rpc instance
  register(commandMap);
  let rawIpc;
  try {
    rawIpc = await IpcParentWithWebSocket$1.create({
      webSocket
    });
  } catch (error) {
    throw new VError(error, 'Failed to create rpc connection');
  }
  const ipc = IpcParentWithWebSocket$1.wrap(rawIpc);
  handleIpc(ipc);
  const rpc = createRpc(ipc);
  return rpc;
};

const reconnectDelay = 2000;
const waitForReconnect = async () => {
  await new Promise(resolve => {
    setTimeout(resolve, reconnectDelay);
  });
};
const connect = async ({
  commandMap,
  wsUrl
}) => {
  const webSocket = new WebSocket(wsUrl);
  try {
    const rpc = await create$6({
      commandMap,
      webSocket
    });
    return {
      rpc,
      webSocket
    };
  } catch (error) {
    webSocket.close();
    throw error;
  }
};
const create$5 = async ({
  commandMap,
  onClose,
  type
}) => {
  const host = getHost();
  const protocol = getProtocol();
  const wsUrl = getWebSocketUrl(type, host, protocol);
  let connection;
  try {
    connection = await connect({
      commandMap,
      wsUrl
    });
  } catch {
    await waitForReconnect();
    connection = await connect({
      commandMap,
      wsUrl
    });
  }
  if (onClose) {
    connection.webSocket.addEventListener('close', onClose, {
      once: true
    });
  }
  return connection.rpc;
};

const create$4 = async ({
  commandMap,
  onClose,
  type
}) => {
  return createSharedLazyRpc(() => {
    return create$5({
      commandMap,
      onClose,
      type
    });
  });
};

const create$3 = async ({
  commandMap
}) => {
  // TODO create a commandMap per rpc instance
  register(commandMap);
  const ipc = await listen$1(IpcChildWithModuleWorkerAndMessagePort$1);
  handleIpc(ipc);
  const rpc = createRpc(ipc);
  return rpc;
};

const createMockRpc = ({
  commandMap
}) => {
  const invocations = [];
  const invoke = (method, ...params) => {
    invocations.push([method, ...params]);
    const command = commandMap[method];
    if (!command) {
      throw new Error(`command ${method} not found`);
    }
    return command(...params);
  };
  const mockRpc = {
    invocations,
    invoke,
    invokeAndTransfer: invoke
  };
  return mockRpc;
};

const rpcs = Object.create(null);
const set$5 = (id, rpc) => {
  rpcs[id] = rpc;
};
const get$1 = id => {
  return rpcs[id];
};
const remove = id => {
  delete rpcs[id];
};

/* eslint-disable  @typescript-eslint/explicit-function-return-type */
const create$2 = rpcId => {
  return {
    async dispose() {
      const rpc = get$1(rpcId);
      await rpc.dispose();
    },
    // @ts-ignore
    invoke(method, ...params) {
      const rpc = get$1(rpcId);
      // @ts-ignore
      return rpc.invoke(method, ...params);
    },
    // @ts-ignore
    invokeAndTransfer(method, ...params) {
      const rpc = get$1(rpcId);
      // @ts-ignore
      return rpc.invokeAndTransfer(method, ...params);
    },
    registerMockRpc(commandMap) {
      const mockRpc = createMockRpc({
        commandMap
      });
      set$5(rpcId, mockRpc);
      // @ts-ignore
      mockRpc[Symbol.dispose] = () => {
        remove(rpcId);
      };
      // @ts-ignore
      return mockRpc;
    },
    set(rpc) {
      set$5(rpcId, rpc);
    }
  };
};

const Audio = 0;
const Button = 1;
const Col = 2;
const ColGroup = 3;
const Div = 4;
const H1 = 5;
const Input = 6;
const Kbd = 7;
const Span = 8;
const Table = 9;
const TBody = 10;
const Td = 11;
const Text = 12;
const Th = 13;
const THead = 14;
const Tr = 15;
const I = 16;
const Img = 17;
const Root = 0;
const Ins = 20;
const Del = 21;
const H2 = 22;
const H3 = 23;
const H4 = 24;
const H5 = 25;
const H6 = 26;
const Article = 27;
const Aside = 28;
const Footer = 29;
const Header = 30;
const Nav = 40;
const Section = 41;
const Search = 42;
const Dd = 43;
const Dl = 44;
const Figcaption = 45;
const Figure = 46;
const Hr = 47;
const Li = 48;
const Ol = 49;
const P = 50;
const Pre = 51;
const A = 53;
const Abbr = 54;
const Br = 55;
const Cite = 56;
const Data = 57;
const Time = 58;
const Tfoot = 59;
const Ul = 60;
const Video = 61;
const TextArea = 62;
const Select = 63;
const Option = 64;
const Code = 65;
const Label = 66;
const Dt = 67;
const Iframe = 68;
const Main = 69;
const Strong = 70;
const Em = 71;
const Style = 72;
const Html = 73;
const Head = 74;
const Title = 75;
const Meta = 76;
const Canvas = 77;
const Form = 78;
const BlockQuote = 79;
const Quote = 80;
const Circle = 81;
const Defs = 82;
const Ellipse = 83;
const G = 84;
const Line = 85;
const Path = 86;
const Polygon = 87;
const Polyline = 88;
const Rect = 89;
const Svg = 90;
const Use = 91;
const Reference = 100;

const VirtualDomElements = {
  __proto__: null,
  A,
  Abbr,
  Article,
  Aside,
  Audio,
  BlockQuote,
  Br,
  Button,
  Canvas,
  Circle,
  Cite,
  Code,
  Col,
  ColGroup,
  Data,
  Dd,
  Defs,
  Del,
  Div,
  Dl,
  Dt,
  Ellipse,
  Em,
  Figcaption,
  Figure,
  Footer,
  Form,
  G,
  H1,
  H2,
  H3,
  H4,
  H5,
  H6,
  Head,
  Header,
  Hr,
  Html,
  I,
  Iframe,
  Img,
  Input,
  Ins,
  Kbd,
  Label,
  Li,
  Line,
  Main,
  Meta,
  Nav,
  Ol,
  Option,
  P,
  Path,
  Polygon,
  Polyline,
  Pre,
  Quote,
  Rect,
  Reference,
  Root,
  Search,
  Section,
  Select,
  Span,
  Strong,
  Style,
  Svg,
  TBody,
  THead,
  Table,
  Td,
  Text,
  TextArea,
  Tfoot,
  Th,
  Time,
  Title,
  Tr,
  Ul,
  Use,
  Video
};

const Web = 1;
const Electron = 2;
const Remote = 3;

const RendererProcess = 1670;
const RendererWorker = 1;

const SetDom2 = 'Viewlet.setDom2';

const {
  invoke: invoke$3,
  set: set$4
} = create$2(RendererProcess);

const {
  invoke: invoke$2,
  invokeAndTransfer,
  set: set$3
} = create$2(RendererWorker);

const toCommandId = key => {
  const dotIndex = key.indexOf('.');
  return key.slice(dotIndex + 1);
};
const create$1 = () => {
  const commandQueues = new Map();
  const generations = Object.create(null);
  const states = Object.create(null);
  const commandMapRef = Object.create(null);
  const commandsById = Object.create(null);
  const getGeneration = uid => generations[uid] || 0;
  const isCurrentGeneration = (uid, generation) => {
    return states[uid] !== undefined && getGeneration(uid) === generation;
  };
  const updateState = (uid, generation, fallbackState, updater) => {
    if (!isCurrentGeneration(uid, generation)) {
      return Promise.resolve(fallbackState);
    }
    const current = states[uid];
    const updatedState = updater(current.newState);
    if (updatedState !== current.newState) {
      states[uid] = {
        newState: updatedState,
        oldState: current.oldState,
        scheduledState: updatedState
      };
    }
    return Promise.resolve(updatedState);
  };
  const createAsyncCommandContext = (uid, generation) => {
    let latestState = states[uid].newState;
    return {
      getState: () => {
        if (isCurrentGeneration(uid, generation)) {
          latestState = states[uid].newState;
        }
        return latestState;
      },
      updateState: async updater => {
        latestState = await updateState(uid, generation, latestState, updater);
        return latestState;
      }
    };
  };
  const enqueueCommand = async (uid, command) => {
    const previous = commandQueues.get(uid) || Promise.resolve();
    const run = async () => {
      try {
        await previous;
      } catch {
        // The previous caller receives its error; later commands must still run.
      }
      await command();
    };
    const current = run();
    commandQueues.set(uid, current);
    try {
      await current;
    } finally {
      if (commandQueues.get(uid) === current) {
        commandQueues.delete(uid);
      }
    }
  };
  return {
    clear() {
      commandQueues.clear();
      for (const key of Object.keys(states)) {
        delete states[key];
      }
    },
    createDirectEventCommandMap(requestRender) {
      return {
        async 'Viewlet.executeViewletCommand'(uid, command, ...args) {
          const fn = commandsById[command];
          if (!fn) {
            throw new Error(`Viewlet command not found: ${command}`);
          }
          await fn(uid, ...args);
          await requestRender(uid);
        }
      };
    },
    diff(uid, modules, numbers) {
      const {
        oldState,
        scheduledState
      } = states[uid];
      const diffResult = [];
      for (let i = 0; i < modules.length; i++) {
        const fn = modules[i];
        if (!fn(oldState, scheduledState)) {
          diffResult.push(numbers[i]);
        }
      }
      return diffResult;
    },
    dispose(uid) {
      commandQueues.delete(uid);
      delete states[uid];
    },
    get(uid) {
      return states[uid];
    },
    getCommandIds() {
      const keys = Object.keys(commandMapRef);
      const ids = keys.map(toCommandId);
      return ids;
    },
    getKeys() {
      return Object.keys(states).map(Number);
    },
    registerCommands(commandMap) {
      Object.assign(commandMapRef, commandMap);
      for (const [key, fn] of Object.entries(commandMap)) {
        commandsById[toCommandId(key)] = fn;
      }
    },
    set(uid, oldState, newState, scheduledState) {
      const current = states[uid];
      if (!current || oldState === newState && newState !== current.newState) {
        generations[uid] = getGeneration(uid) + 1;
      }
      states[uid] = {
        newState,
        oldState,
        scheduledState: scheduledState ?? newState
      };
    },
    wrapAsyncCommand(fn) {
      const wrapped = async (uid, ...args) => {
        const generation = getGeneration(uid);
        const context = createAsyncCommandContext(uid, generation);
        await fn(context, ...args);
      };
      return wrapped;
    },
    wrapCommand(fn) {
      const wrapped = async (uid, ...args) => {
        const generation = getGeneration(uid);
        const {
          newState,
          oldState
        } = states[uid];
        const newerState = await fn(newState, ...args);
        if (oldState === newerState || newState === newerState) {
          return;
        }
        if (!isCurrentGeneration(uid, generation)) {
          return;
        }
        const latestOld = states[uid];
        const latestNew = {
          ...latestOld.newState,
          ...newerState
        };
        states[uid] = {
          newState: latestNew,
          oldState: latestOld.oldState,
          scheduledState: latestNew
        };
      };
      return wrapped;
    },
    wrapGetter(fn) {
      const wrapped = (uid, ...args) => {
        const {
          newState
        } = states[uid];
        return fn(newState, ...args);
      };
      return wrapped;
    },
    wrapLoadContent(fn) {
      const wrapped = async (uid, ...args) => {
        const generation = getGeneration(uid);
        const {
          newState,
          oldState
        } = states[uid];
        const result = await fn(newState, ...args);
        const {
          error,
          state
        } = result;
        if (oldState === state || newState === state) {
          return {
            error
          };
        }
        if (!isCurrentGeneration(uid, generation)) {
          return {
            error
          };
        }
        const latestOld = states[uid];
        const latestNew = {
          ...latestOld.newState,
          ...state
        };
        states[uid] = {
          newState: latestNew,
          oldState: latestOld.oldState,
          scheduledState: latestNew
        };
        return {
          error
        };
      };
      return wrapped;
    },
    wrapSerialAsyncCommand(fn) {
      const wrapped = async (uid, ...args) => {
        await enqueueCommand(uid, async () => {
          if (!states[uid]) {
            return;
          }
          const generation = getGeneration(uid);
          const context = createAsyncCommandContext(uid, generation);
          await fn(context, ...args);
        });
      };
      return wrapped;
    },
    wrapSerialCommand(fn) {
      const wrapped = async (uid, ...args) => {
        await enqueueCommand(uid, async () => {
          if (!states[uid]) {
            return;
          }
          const generation = getGeneration(uid);
          const {
            newState,
            oldState
          } = states[uid];
          const newerState = await fn(newState, ...args);
          if (oldState === newerState || newState === newerState) {
            return;
          }
          if (!isCurrentGeneration(uid, generation)) {
            return;
          }
          const latestOld = states[uid];
          const latestNew = {
            ...latestOld.newState,
            ...newerState
          };
          states[uid] = {
            newState: latestNew,
            oldState: latestOld.oldState,
            scheduledState: latestNew
          };
        });
      };
      return wrapped;
    }
  };
};
const terminate = () => {
  globalThis.close();
};

const {
  dispose: dispose$4,
  get,
  getCommandIds,
  getKeys: getKeys$1,
  registerCommands,
  set: set$2,
  wrapCommand,
  wrapLoadContent
} = create$1();

const create = (uid, uri, x, y, width, height, _savedState, parentUid, platform, assetDir) => {
  const state = {
    assetDir,
    errorMessage: '',
    height,
    initial: true,
    message: '',
    parentUid,
    platform,
    processes: [],
    rootPid: -1,
    supported: true,
    total: 0,
    uid,
    uri,
    width,
    x,
    y
  };
  set$2(uid, state, state);
  return state;
};

const diff2 = uid => {
  const {
    oldState,
    scheduledState
  } = get(uid);
  return oldState.initial === scheduledState.initial && oldState.errorMessage === scheduledState.errorMessage && oldState.message === scheduledState.message && oldState.processes === scheduledState.processes && oldState.total === scheduledState.total ? [] : [1];
};

const state$2 = {
  rpc: undefined
};
const set$1 = value => {
  state$2.rpc = value;
};
const clear = () => {
  state$2.rpc = undefined;
};
const invoke$1 = (method, ...params) => {
  const {
    rpc
  } = state$2;
  if (!rpc) {
    throw new Error('File Watcher Explorer RPC is not initialized');
  }
  return rpc.invoke(method, ...params);
};
const dispose$3 = async () => {
  const {
    rpc
  } = state$2;
  state$2.rpc = undefined;
  await rpc?.dispose();
};

const launchFileWatcherExplorerElectron = async () => {
  return create$7({
    commandMap: {},
    send: async port => {
      await invokeAndTransfer('SendMessagePortToExtensionHostWorker.sendMessagePortToFileWatcherExplorer', port);
    }
  });
};

const commandNotFoundRegex = /command not found|not found/i;
const launchFileWatcherExplorerNode = async onClose => {
  try {
    const {
      protocols,
      url
    } = await invoke$2('WebSocketCapability.create', 'file-watcher-explorer');
    const webSocket = new WebSocket(url, protocols);
    webSocket.addEventListener('close', onClose);
    return await create$6({
      commandMap: {},
      webSocket
    });
  } catch (error) {
    if (!(error instanceof Error && (error.message.includes('WebSocketCapability.create') || error.message.includes('module WebSocketCapability not found')) && commandNotFoundRegex.test(error.message))) {
      throw error;
    }
  }
  return create$4({
    commandMap: {},
    onClose,
    type: 'file-watcher-explorer'
  });
};

const state$1 = {
  initializedPlatform: 0
};
const handleClose = () => {
  state$1.initializedPlatform = 0;
  clear();
};
const initializeFileWatcherExplorer = async platform => {
  if (state$1.initializedPlatform === platform) {
    return;
  }
  if (platform === Electron) {
    set$1(await launchFileWatcherExplorerElectron());
    state$1.initializedPlatform = platform;
    return;
  }
  if (platform === Remote) {
    set$1(await launchFileWatcherExplorerNode(handleClose));
    state$1.initializedPlatform = platform;
  }
};
const dispose$2 = async () => {
  state$1.initializedPlatform = 0;
  await dispose$3();
};

const webMessage = 'File Watcher Explorer is not supported on web.';
const refresh = async state => {
  if (state.platform === Web) {
    return {
      ...state,
      initial: false,
      message: webMessage,
      supported: false
    };
  }
  try {
    await initializeFileWatcherExplorer(state.platform);
    const rootPid = state.rootPid === -1 ? await invoke$1('ProcessId.getMainProcessId', {
      includeElectronData: state.platform === Electron
    }) : state.rootPid;
    const snapshot = await invoke$1('FileWatcherExplorer.getSnapshot', rootPid);
    return {
      ...state,
      errorMessage: '',
      initial: false,
      message: snapshot.message,
      processes: snapshot.processes,
      rootPid,
      supported: snapshot.supported,
      total: snapshot.total
    };
  } catch (error) {
    return {
      ...state,
      errorMessage: error instanceof Error ? error.message : String(error),
      initial: false
    };
  }
};

const intervals = new Map();
const pending = new Set();
const dispose$1 = uid => {
  const interval = intervals.get(uid);
  if (interval) {
    clearInterval(interval);
    intervals.delete(uid);
  }
  pending.delete(uid);
};
const update = async uid => {
  if (!getKeys$1().includes(uid)) {
    dispose$1(uid);
    return;
  }
  if (pending.has(uid)) {
    return;
  }
  pending.add(uid);
  try {
    await wrapCommand(refresh)(uid);
    await invoke$2('Viewlet.requestRender', uid);
  } catch (error) {
    console.error(error);
  } finally {
    pending.delete(uid);
  }
};
const start = uid => {
  if (intervals.has(uid)) {
    return;
  }
  intervals.set(uid, setInterval(() => void update(uid), 2000));
};

const dispose = async uid => {
  dispose$1(uid);
  dispose$4(uid);
  if (getKeys$1().length === 0) {
    await dispose$2();
  }
};

const createE2eFixtureWatcher = async (state, marker) => {
  await invoke$1('FileWatcherExplorer.createE2eFixtureWatcher', marker);
  return refresh(state);
};
const disposeE2eFixtureWatcher = async (state, marker) => {
  await invoke$1('FileWatcherExplorer.disposeE2eFixtureWatcher', marker);
  return refresh(state);
};

const getKeyBindings = () => [];

const state = {
  connected: false
};
const isConnected = () => {
  const {
    connected
  } = state;
  return connected;
};
const set = rpc => {
  set$4(rpc);
  state.connected = true;
};
const invoke = (method, ...params) => invoke$3(method, ...params);

const handleMessagePort = async (port, commandMap) => {
  const executeViewletCommand = async (uid, command, ...args) => {
    const fn = commandMap[`FileWatcherExplorer.${command}`];
    if (typeof fn !== 'function') {
      throw new TypeError(`Viewlet command not found: ${command}`);
    }
    await fn(uid, ...args);
    await invoke$2('Viewlet.requestRender', uid);
  };
  set(await create$9({
    commandMap: {
      'Viewlet.executeViewletCommand': executeViewletCommand
    },
    messagePort: port
  }));
};

const loadContent = async state => {
  const newState = await refresh(state);
  if (!newState.errorMessage && newState.supported) {
    start(newState.uid);
  }
  return {
    error: undefined,
    state: newState
  };
};

const mergeClassNames = (...classNames) => {
  return classNames.filter(Boolean).join(' ');
};

const text = data => {
  return {
    childCount: 0,
    text: data,
    type: Text
  };
};

new Set(Object.values(VirtualDomElements));

const SetText = 1;
const Replace = 2;
const SetAttribute = 3;
const RemoveAttribute = 4;
const Add = 6;
const NavigateChild = 7;
const NavigateParent = 8;
const RemoveChild = 9;
const NavigateSibling = 10;
const SetReferenceNodeUid = 11;

const isKey = key => {
  return key !== 'type' && key !== 'childCount';
};

const getKeys = node => {
  const keys = Object.keys(node).filter(isKey);
  return keys;
};

const arrayToTree = nodes => {
  const result = [];
  let i = 0;
  while (i < nodes.length) {
    const node = nodes[i];
    const {
      children,
      nodesConsumed
    } = getChildrenWithCount(nodes, i + 1, node.childCount || 0);
    result.push({
      node,
      children
    });
    i += 1 + nodesConsumed;
  }
  return result;
};
const getChildrenWithCount = (nodes, startIndex, childCount) => {
  if (childCount === 0) {
    return {
      children: [],
      nodesConsumed: 0
    };
  }
  const children = [];
  let i = startIndex;
  let remaining = childCount;
  let totalConsumed = 0;
  while (remaining > 0 && i < nodes.length) {
    const node = nodes[i];
    const nodeChildCount = node.childCount || 0;
    const {
      children: nodeChildren,
      nodesConsumed
    } = getChildrenWithCount(nodes, i + 1, nodeChildCount);
    children.push({
      node,
      children: nodeChildren
    });
    const nodeSize = 1 + nodesConsumed;
    i += nodeSize;
    totalConsumed += nodeSize;
    remaining--;
  }
  return {
    children,
    nodesConsumed: totalConsumed
  };
};

const compareNodes = (oldNode, newNode) => {
  // Check if node type changed - return null to signal incompatible nodes
  // (caller should handle this with a Replace operation)
  if (oldNode.type !== newNode.type) {
    return null;
  }
  const patches = [];
  // Handle reference nodes - special handling for uid changes
  if (oldNode.type === Reference && oldNode.uid !== newNode.uid) {
    patches.push({
      type: SetReferenceNodeUid,
      uid: newNode.uid
    });
  }
  // Handle text nodes
  if (oldNode.type === Text && newNode.type === Text) {
    if (oldNode.text !== newNode.text) {
      patches.push({
        type: SetText,
        value: newNode.text
      });
    }
    return patches;
  }
  // Compare attributes
  const oldKeys = getKeys(oldNode).filter(key => oldNode.type !== Reference || key !== 'uid');
  const newKeys = getKeys(newNode).filter(key => newNode.type !== Reference || key !== 'uid');
  // Check for attribute changes
  for (const key of newKeys) {
    if (oldNode[key] !== newNode[key]) {
      patches.push({
        type: SetAttribute,
        key,
        value: newNode[key]
      });
    }
  }
  // Check for removed attributes
  for (const key of oldKeys) {
    if (!Object.hasOwn(newNode, key)) {
      patches.push({
        type: RemoveAttribute,
        key
      });
    }
  }
  return patches;
};

const treeToArray = node => {
  const result = [];
  const stack = [node];
  while (stack.length > 0) {
    const current = stack.pop();
    result.push(current.node);
    for (let i = current.children.length - 1; i >= 0; i--) {
      stack.push(current.children[i]);
    }
  }
  return result;
};

const navigateToChild = (patches, currentChildIndex, index) => {
  if (currentChildIndex === -1) {
    patches.push({
      type: NavigateChild,
      index
    });
    return index;
  }
  if (currentChildIndex !== index) {
    patches.push({
      type: NavigateSibling,
      index
    });
  }
  return index;
};
const navigateToParent = (patches, currentChildIndex) => {
  if (currentChildIndex >= 0) {
    patches.push({
      type: NavigateParent
    });
  }
  return -1;
};
const addTree = (newNode, patches) => {
  patches.push({
    type: Add,
    nodes: treeToArray(newNode)
  });
};
const replaceTree = (newNode, patches) => {
  patches.push({
    type: Replace,
    nodes: treeToArray(newNode)
  });
};
const diffExistingChild = (oldNode, newNode, patches, currentChildIndex, index) => {
  const nodePatches = compareNodes(oldNode.node, newNode.node);
  if (nodePatches === null) {
    const nextChildIndex = navigateToChild(patches, currentChildIndex, index);
    replaceTree(newNode, patches);
    return nextChildIndex;
  }
  const hasChildrenToCompare = oldNode.children.length > 0 || newNode.children.length > 0;
  if (nodePatches.length === 0 && !hasChildrenToCompare) {
    return currentChildIndex;
  }
  const nextChildIndex = navigateToChild(patches, currentChildIndex, index);
  if (nodePatches.length > 0) {
    patches.push(...nodePatches);
  }
  if (hasChildrenToCompare) {
    diffChildren(oldNode.children, newNode.children, patches);
  }
  return nextChildIndex;
};
const diffRootNode = (oldNode, newNode, patches) => {
  const nodePatches = compareNodes(oldNode.node, newNode.node);
  if (nodePatches === null) {
    replaceTree(newNode, patches);
    return;
  }
  if (nodePatches.length > 0) {
    patches.push(...nodePatches);
  }
  if (oldNode.children.length > 0 || newNode.children.length > 0) {
    diffChildren(oldNode.children, newNode.children, patches);
  }
};
const diffChildren = (oldChildren, newChildren, patches) => {
  const maxLength = Math.max(oldChildren.length, newChildren.length);
  let currentChildIndex = -1;
  const indicesToRemove = [];
  for (let i = 0; i < maxLength; i++) {
    const oldNode = oldChildren[i];
    const newNode = newChildren[i];
    if (!oldNode && !newNode) {
      continue;
    }
    if (!oldNode) {
      currentChildIndex = navigateToParent(patches, currentChildIndex);
      addTree(newNode, patches);
      continue;
    }
    if (!newNode) {
      indicesToRemove.push(i);
      continue;
    }
    currentChildIndex = diffExistingChild(oldNode, newNode, patches, currentChildIndex, i);
  }
  navigateToParent(patches, currentChildIndex);
  for (let j = indicesToRemove.length - 1; j >= 0; j--) {
    patches.push({
      type: RemoveChild,
      index: indicesToRemove[j]
    });
  }
};
const diffTrees = (oldTree, newTree, patches, path) => {
  if (path.length === 0 && oldTree.length === 1 && newTree.length === 1) {
    diffRootNode(oldTree[0], newTree[0], patches);
    return;
  }
  diffChildren(oldTree, newTree, patches);
};

const removeTrailingNavigationPatches = patches => {
  while (patches.length > 0) {
    const patch = patches.at(-1);
    if (patch.type !== NavigateChild && patch.type !== NavigateParent && patch.type !== NavigateSibling) {
      break;
    }
    patches.pop();
  }
  return patches;
};

const diffTree = (oldNodes, newNodes) => {
  // Step 1: Convert flat arrays to tree structures
  const oldTree = arrayToTree(oldNodes);
  const newTree = arrayToTree(newNodes);
  // Step 3: Compare the trees
  const patches = [];
  diffTrees(oldTree, newTree, patches, []);
  // Remove trailing navigation patches since they serve no purpose
  return removeTrailingNavigationPatches(patches);
};

const ColumnHeader = 'columnheader';
const Grid = 'grid';
const GridCell = 'gridcell';
const Row = 'row';
const RowGroup = 'rowgroup';

const tableHeadNode = {
  childCount: 1,
  role: RowGroup,
  type: THead
};
const headerRowNode = {
  childCount: 3,
  role: Row,
  type: Tr
};
const headerCellNode = {
  childCount: 1,
  className: 'FileWatcherExplorerHeaderCell',
  role: ColumnHeader,
  type: Th
};
const messageNode = {
  childCount: 1,
  className: mergeClassNames('FileWatcherExplorer', 'FileWatcherExplorerMessage'),
  type: Div
};
const rootNode = {
  childCount: 2,
  className: 'FileWatcherExplorer',
  type: Div
};
const summaryNode = {
  childCount: 1,
  className: 'FileWatcherExplorerSummary',
  type: Div
};
const cell = (className, value) => [{
  childCount: 1,
  className,
  role: GridCell,
  type: Td
}, text(value)];
const header = value => [headerCellNode, text(value)];
const getTableDom = state => {
  const {
    processes
  } = state;
  return [{
    ariaLabel: 'File Watcher Explorer',
    ariaRowCount: processes.length + 1,
    childCount: 2,
    className: 'FileWatcherExplorerTable',
    role: Grid,
    type: Table
  }, tableHeadNode, headerRowNode, ...header('Process'), ...header('PID'), ...header('Watchers'), {
    childCount: processes.length,
    role: RowGroup,
    type: TBody
  }, ...processes.flatMap(processInfo => [{
    childCount: 3,
    className: 'FileWatcherExplorerRow',
    'data-pid': processInfo.pid,
    role: Row,
    title: processInfo.command,
    type: Tr
  }, ...cell(mergeClassNames('FileWatcherExplorerCell', 'FileWatcherExplorerNameCell'), processInfo.name), ...cell('FileWatcherExplorerCell', String(processInfo.pid)), ...cell(mergeClassNames('FileWatcherExplorerCell', 'FileWatcherExplorerWatcherCountCell'), String(processInfo.watcherCount))])];
};
const getDom = state => {
  const {
    errorMessage,
    initial,
    message,
    processes,
    total
  } = state;
  if (initial) {
    return [];
  }
  const displayMessage = errorMessage || message;
  if (displayMessage) {
    return [messageNode, text(displayMessage)];
  }
  return [rootNode, summaryNode, text(`${total} watchers across ${processes.length} processes`), ...getTableDom(state)];
};
const renderItems = (_oldState, newState) => [SetDom2, newState.uid, getDom(newState)];

const render2 = async (uid, diffResult) => {
  const {
    oldState,
    scheduledState
  } = get(uid);
  set$2(uid, scheduledState, scheduledState);
  if (diffResult.length === 0) {
    return [];
  }
  const oldDom = renderItems(oldState, oldState)[2];
  const newDom = renderItems(scheduledState, scheduledState)[2];
  const commands = [['Viewlet.setPatches', uid, diffTree(oldDom, newDom)]];
  if (!isConnected()) {
    return commands;
  }
  const transactionId = await invoke('Viewlet.queueCommands', uid, commands);
  return [['Viewlet.commitPending', uid, transactionId]];
};

const renderEventListeners = () => [];

const handleDirectMessagePort = port => handleMessagePort(port, commandMap);
const commandMap = {
  'FileWatcherExplorer.create': create,
  'FileWatcherExplorer.createE2eFixtureWatcher': wrapCommand(createE2eFixtureWatcher),
  'FileWatcherExplorer.diff2': diff2,
  'FileWatcherExplorer.dispose': dispose,
  'FileWatcherExplorer.disposeE2eFixtureWatcher': wrapCommand(disposeE2eFixtureWatcher),
  'FileWatcherExplorer.getCommandIds': getCommandIds,
  'FileWatcherExplorer.getKeyBindings': getKeyBindings,
  'FileWatcherExplorer.handleMessagePort': handleDirectMessagePort,
  'FileWatcherExplorer.loadContent': wrapLoadContent(loadContent),
  'FileWatcherExplorer.refresh': wrapCommand(refresh),
  'FileWatcherExplorer.render2': render2,
  'FileWatcherExplorer.renderEventListeners': renderEventListeners,
  'FileWatcherExplorer.terminate': terminate
};

const listen = async () => {
  registerCommands(commandMap);
  set$3(await create$3({
    commandMap: commandMap
  }));
};

void listen();
