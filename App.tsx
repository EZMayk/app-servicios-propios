import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

type Producto = {
  id: string;
  nombre: string;
  precio: number;
  categoria: string;
  stock: number;
};

type FormProducto = {
  nombre: string;
  precio: string;
  categoria: string;
  stock: string;
};

const API_BASE_URL =
  Platform.OS === 'web'
    ? 'http://localhost:3000'
    : 'https://nokia-mystery-penny-pump.trycloudflare.com';

const initialForm: FormProducto = {
  nombre: '',
  precio: '',
  categoria: '',
  stock: '',
};

const formatCurrency = (value: number) => `$${value.toFixed(2)}`;

export default function App() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [form, setForm] = useState<FormProducto>(initialForm);
  const [busqueda, setBusqueda] = useState('');
  const [categoriaActiva, setCategoriaActiva] = useState('Todas');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const categorias = useMemo(() => {
    const uniqueCategories = new Set(productos.map((producto) => producto.categoria));
    return ['Todas', ...Array.from(uniqueCategories).sort()];
  }, [productos]);

  const productosFiltrados = useMemo(() => {
    const query = busqueda.trim().toLowerCase();

    return productos.filter((producto) => {
      const coincideCategoria =
        categoriaActiva === 'Todas' || producto.categoria === categoriaActiva;
      const coincideBusqueda =
        producto.nombre.toLowerCase().includes(query) ||
        producto.categoria.toLowerCase().includes(query);

      return coincideCategoria && coincideBusqueda;
    });
  }, [busqueda, categoriaActiva, productos]);

  const inventario = useMemo(
    () =>
      productos.reduce(
        (acc, producto) => ({
          unidades: acc.unidades + producto.stock,
          valor: acc.valor + producto.stock * producto.precio,
        }),
        { unidades: 0, valor: 0 },
      ),
    [productos],
  );

  const cargarProductos = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError(null);

      const response = await fetch(`${API_BASE_URL}/productos`);

      if (!response.ok) {
        throw new Error(`Respuesta HTTP ${response.status}`);
      }

      const data = (await response.json()) as Producto[];
      setProductos(data);
    } catch (currentError) {
      const message =
        currentError instanceof Error
          ? currentError.message
          : 'No se pudo conectar con la API.';

      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    cargarProductos();
  }, [cargarProductos]);

  const updateForm = (field: keyof FormProducto, value: string) => {
    setForm((currentForm) => ({ ...currentForm, [field]: value }));
  };

  const agregarProducto = async () => {
    const precio = Number(form.precio.replace(',', '.'));
    const stock = Number(form.stock);

    if (!form.nombre.trim() || !form.categoria.trim() || Number.isNaN(precio) || Number.isNaN(stock)) {
      Alert.alert('Datos incompletos', 'Ingresa nombre, categoria, precio y stock validos.');
      return;
    }

    const nuevoProducto = {
      nombre: form.nombre.trim(),
      precio,
      categoria: form.categoria.trim(),
      stock,
    };

    try {
      setSaving(true);
      setError(null);

      const response = await fetch(`${API_BASE_URL}/productos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(nuevoProducto),
      });

      if (!response.ok) {
        throw new Error(`Respuesta HTTP ${response.status}`);
      }

      const productoCreado = (await response.json()) as Producto;
      setProductos((currentProducts) => [productoCreado, ...currentProducts]);
      setForm(initialForm);
    } catch (currentError) {
      const message =
        currentError instanceof Error ? currentError.message : 'No se pudo guardar el producto.';
      Alert.alert('Error al guardar', message);
    } finally {
      setSaving(false);
    }
  };

  const eliminarProducto = async (producto: Producto) => {
    const confirmar = async () => {
      try {
        setDeletingId(producto.id);
        setError(null);

        const response = await fetch(`${API_BASE_URL}/productos/${producto.id}`, {
          method: 'DELETE',
        });

        if (!response.ok) {
          throw new Error(`Respuesta HTTP ${response.status}`);
        }

        setProductos((currentProducts) =>
          currentProducts.filter((currentProduct) => currentProduct.id !== producto.id),
        );
      } catch (currentError) {
        const message =
          currentError instanceof Error
            ? currentError.message
            : 'No se pudo eliminar el producto.';
        Alert.alert('Error al eliminar', message);
      } finally {
        setDeletingId(null);
      }
    };

    if (Platform.OS === 'web') {
      confirmar();
      return;
    }

    Alert.alert('Eliminar producto', `Quieres eliminar "${producto.nombre}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: confirmar },
    ]);
  };

  const renderProducto = ({ item }: { item: Producto }) => (
    <View style={styles.productCard}>
      <View style={styles.productTop}>
        <View style={styles.productTitleGroup}>
          <Text style={styles.productName}>{item.nombre}</Text>
          <Text style={styles.productCategory}>{item.categoria}</Text>
        </View>
        <Text style={styles.productPrice}>{formatCurrency(item.precio)}</Text>
      </View>

      <View style={styles.productBottom}>
        <View>
          <Text style={styles.smallLabel}>Stock</Text>
          <Text style={styles.stockValue}>{item.stock} unidades</Text>
        </View>
        <Pressable
          disabled={deletingId === item.id}
          onPress={() => eliminarProducto(item)}
          style={({ pressed }) => [
            styles.deleteButton,
            pressed && styles.pressed,
            deletingId === item.id && styles.disabledButton,
          ]}
        >
          <Text style={styles.deleteButtonText}>
            {deletingId === item.id ? 'Eliminando...' : 'Eliminar'}
          </Text>
        </Pressable>
      </View>
    </View>
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>Gestion comercial</Text>
          <Text style={styles.title}>Inventario de productos</Text>
          <Text style={styles.subtitle}>Alta, consulta, filtrado y eliminacion desde API REST.</Text>
        </View>

        <View style={styles.shell}>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{productos.length}</Text>
              <Text style={styles.statLabel}>Productos</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{inventario.unidades}</Text>
              <Text style={styles.statLabel}>Unidades</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{formatCurrency(inventario.valor)}</Text>
              <Text style={styles.statLabel}>Valor stock</Text>
            </View>
          </View>

          <View style={styles.formPanel}>
            <Text style={styles.sectionTitle}>Nuevo producto</Text>
            <TextInput
              placeholder="Nombre del producto"
              placeholderTextColor="#94a3b8"
              value={form.nombre}
              onChangeText={(value) => updateForm('nombre', value)}
              style={styles.input}
            />
            <View style={styles.inputRow}>
              <TextInput
                keyboardType="decimal-pad"
                placeholder="Precio"
                placeholderTextColor="#94a3b8"
                value={form.precio}
                onChangeText={(value) => updateForm('precio', value)}
                style={[styles.input, styles.rowInput]}
              />
              <TextInput
                keyboardType="number-pad"
                placeholder="Stock"
                placeholderTextColor="#94a3b8"
                value={form.stock}
                onChangeText={(value) => updateForm('stock', value)}
                style={[styles.input, styles.rowInput]}
              />
            </View>
            <TextInput
              placeholder="Categoria"
              placeholderTextColor="#94a3b8"
              value={form.categoria}
              onChangeText={(value) => updateForm('categoria', value)}
              style={styles.input}
            />
            <Pressable
              disabled={saving}
              onPress={agregarProducto}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressed,
                saving && styles.disabledButton,
              ]}
            >
              <Text style={styles.primaryButtonText}>
                {saving ? 'Guardando...' : 'Agregar producto'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.filterPanel}>
            <TextInput
              placeholder="Buscar por nombre o categoria"
              placeholderTextColor="#94a3b8"
              value={busqueda}
              onChangeText={setBusqueda}
              style={styles.searchInput}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoryList}
            >
              {categorias.map((categoria) => {
                const active = categoriaActiva === categoria;
                return (
                  <Pressable
                    key={categoria}
                    onPress={() => setCategoriaActiva(categoria)}
                    style={[styles.categoryButton, active && styles.categoryButtonActive]}
                  >
                    <Text
                      style={[
                        styles.categoryButtonText,
                        active && styles.categoryButtonTextActive,
                      ]}
                    >
                      {categoria}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {loading ? (
            <View style={styles.centerState}>
              <ActivityIndicator size="large" color="#0f766e" />
              <Text style={styles.stateText}>Cargando inventario...</Text>
            </View>
          ) : error ? (
            <View style={styles.centerState}>
              <Text style={styles.errorTitle}>No se pudo cargar la API</Text>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable style={styles.primaryButton} onPress={() => cargarProductos()}>
                <Text style={styles.primaryButtonText}>Reintentar</Text>
              </Pressable>
            </View>
          ) : (
            <FlatList
              data={productosFiltrados}
              keyExtractor={(item) => item.id}
              renderItem={renderProducto}
              ListHeaderComponent={
                <Text style={styles.resultsText}>
                  {productosFiltrados.length} resultado(s) encontrados
                </Text>
              }
              ListEmptyComponent={
                <Text style={styles.emptyText}>No hay productos con ese filtro.</Text>
              }
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => cargarProductos(true)}
                  tintColor="#0f766e"
                />
              }
            />
          )}
        </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#111827',
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 18,
    paddingTop: 18,
  },
  eyebrow: {
    color: '#5eead4',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0,
    textTransform: 'uppercase',
  },
  title: {
    color: '#f9fafb',
    fontSize: 30,
    fontWeight: '900',
    marginTop: 5,
  },
  subtitle: {
    color: '#d1d5db',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  shell: {
    backgroundColor: '#f3f4f6',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    flex: 1,
    paddingTop: 14,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
  },
  statBox: {
    backgroundColor: '#ffffff',
    borderColor: '#e5e7eb',
    borderRadius: 8,
    borderWidth: 1,
    flex: 1,
    minHeight: 76,
    padding: 10,
  },
  statValue: {
    color: '#111827',
    fontSize: 17,
    fontWeight: '900',
  },
  statLabel: {
    color: '#6b7280',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  formPanel: {
    backgroundColor: '#ffffff',
    borderColor: '#e5e7eb',
    borderRadius: 8,
    borderWidth: 1,
    marginHorizontal: 12,
    marginTop: 12,
    padding: 12,
  },
  sectionTitle: {
    color: '#111827',
    fontSize: 16,
    fontWeight: '900',
    marginBottom: 10,
  },
  input: {
    backgroundColor: '#f9fafb',
    borderColor: '#d1d5db',
    borderRadius: 8,
    borderWidth: 1,
    color: '#111827',
    fontSize: 14,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 10,
  },
  rowInput: {
    flex: 1,
  },
  primaryButton: {
    alignItems: 'center',
    backgroundColor: '#0f766e',
    borderRadius: 8,
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 44,
    paddingHorizontal: 14,
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '900',
  },
  filterPanel: {
    marginTop: 12,
  },
  searchInput: {
    backgroundColor: '#ffffff',
    borderColor: '#d1d5db',
    borderRadius: 8,
    borderWidth: 1,
    color: '#111827',
    fontSize: 14,
    marginHorizontal: 12,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  categoryList: {
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  categoryButton: {
    backgroundColor: '#ffffff',
    borderColor: '#d1d5db',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  categoryButtonActive: {
    backgroundColor: '#134e4a',
    borderColor: '#134e4a',
  },
  categoryButtonText: {
    color: '#374151',
    fontSize: 13,
    fontWeight: '800',
  },
  categoryButtonTextActive: {
    color: '#ffffff',
  },
  listContent: {
    gap: 10,
    paddingBottom: 26,
    paddingHorizontal: 12,
  },
  resultsText: {
    color: '#4b5563',
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 2,
  },
  productCard: {
    backgroundColor: '#ffffff',
    borderColor: '#e5e7eb',
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
  },
  productTop: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  productTitleGroup: {
    flex: 1,
  },
  productName: {
    color: '#111827',
    fontSize: 15,
    fontWeight: '900',
    lineHeight: 21,
  },
  productCategory: {
    color: '#0f766e',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 5,
  },
  productPrice: {
    color: '#166534',
    fontSize: 16,
    fontWeight: '900',
  },
  productBottom: {
    alignItems: 'center',
    borderTopColor: '#f3f4f6',
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
  },
  smallLabel: {
    color: '#6b7280',
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  stockValue: {
    color: '#111827',
    fontSize: 14,
    fontWeight: '900',
    marginTop: 2,
  },
  deleteButton: {
    backgroundColor: '#fee2e2',
    borderRadius: 8,
    minHeight: 38,
    minWidth: 104,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  deleteButtonText: {
    color: '#991b1b',
    fontSize: 13,
    fontWeight: '900',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.72,
  },
  disabledButton: {
    opacity: 0.58,
  },
  centerState: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  stateText: {
    color: '#4b5563',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 12,
  },
  errorTitle: {
    color: '#991b1b',
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  emptyText: {
    color: '#6b7280',
    fontSize: 14,
    fontWeight: '700',
    padding: 20,
    textAlign: 'center',
  },
});
