import type { __ENTITY_PASCAL__ } from '@__APP_NAME__/shared';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { api } from './src/api';
import { useChangeEvents } from './src/useChangeEvents';

function Screen() {
  const [rows, setRows] = useState<__ENTITY_PASCAL__[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .list__ENTITY_PASCAL_PLURAL__()
      .then((next) => {
        setRows(next);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(load, [load]);

  // Live updates: refetch whenever the API signals a change (no-op when they are off).
  useChangeEvents(
    '/api/v1/__ENTITY__/events',
    '__ENTITY__-changed',
    useCallback(() => {
      api
        .list__ENTITY_PASCAL_PLURAL__()
        .then((next) =>
          setRows((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next)),
        )
        .catch(() => {});
    }, []),
  );

  async function add() {
    if (!name.trim()) return;
    try {
      const created = await api.create__ENTITY_PASCAL__({ name });
      setRows((prev) => [created, ...prev]);
      setName('');
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function confirmDelete(row: __ENTITY_PASCAL__) {
    Alert.alert('Delete?', row.name, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          api
            .delete__ENTITY_PASCAL__(row.id)
            .then(() => setRows((prev) => prev.filter((r) => r.id !== row.id)))
            .catch((e: Error) => setError(e.message)),
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>__APP_NAME__</Text>
      <View style={styles.row}>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="New __ENTITY_ONE__"
          accessibilityLabel="New __ENTITY_ONE__ name"
          onSubmitEditing={add}
        />
        <Button title="Add" onPress={add} />
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={rows}
        keyExtractor={(r) => String(r.id)}
        onRefresh={load}
        refreshing={false}
        renderItem={({ item }) => (
          <View style={styles.itemRow}>
            <Text style={styles.item}>
              {item.name} <Text style={styles.small}>{new Date(item.createdAt).toLocaleString()}</Text>
            </Text>
            <Button title="Delete" color="#b00020" onPress={() => confirmDelete(item)} />
          </View>
        )}
      />
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Screen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 16, backgroundColor: '#fff' },
  title: { fontSize: 24, fontWeight: '600', marginVertical: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  input: { flex: 1, borderWidth: 1, borderColor: '#ccc', borderRadius: 6, padding: 10 },
  itemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  item: { flex: 1, paddingVertical: 8, fontSize: 16 },
  small: { fontSize: 12, color: '#777' },
  error: { color: '#b00020', marginBottom: 8 },
});
