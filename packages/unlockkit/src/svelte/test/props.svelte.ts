/** Props that a test can change after mounting. */
export function createProps<Props extends object>(initial: Props): Props {
  const props = $state(initial);
  return props;
}
