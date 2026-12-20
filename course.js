// Each exercise doubles as a runnable example and a result-based challenge.
const chapters = [
  "First queries",
  "Filtering",
  "Summaries",
  "Relationships",
  "Subqueries",
  "Sets & CTEs",
  "Windows",
  "Text & numbers",
  "Reporting",
];
const course =
  `0|From database to screen|Load every product and see how rows become cards.|SELECT * FROM products
0|Read a table|Show all rows and columns from sales.|SELECT * FROM sales
0|Projection|Return product names and prices in table order.|SELECT name, price FROM products
0|Aliases|Show names and prices with the headings item and cost.|SELECT name AS item, price AS cost FROM products
0|Distinct categories|List each category once in alphabetical order.|SELECT DISTINCT category FROM products ORDER BY category
0|Sort prices|Show names and prices from most to least expensive.|SELECT name, price FROM products ORDER BY price DESC
0|Top three|Return the three highest-rated names and ratings, best first.|SELECT name, rating FROM products ORDER BY rating DESC LIMIT 3
1|Price threshold|Show products costing at least 60.|SELECT * FROM products WHERE price >= 60
1|Two conditions|Show names of Furniture items costing less than 100.|SELECT name FROM products WHERE category='Furniture' AND price<100
1|Alternatives|List names of Decor or Kitchen items.|SELECT name FROM products WHERE category='Decor' OR category='Kitchen'
1|Inclusive ranges|Return names and prices between 40 and 90 inclusive.|SELECT name, price FROM products WHERE price BETWEEN 40 AND 90
1|Membership|List product names in Lighting or Furniture.|SELECT name FROM products WHERE category IN ('Lighting','Furniture')
1|Pattern matching|Find product names starting with S.|SELECT name FROM products WHERE name LIKE 'S%'
1|Missing values|Show sales with no buyer recorded.|SELECT * FROM sales WHERE buyer IS NULL
1|Conditional labels|List names and a tier of Premium for prices at least 80, Standard otherwise.|SELECT name, CASE WHEN price>=80 THEN 'Premium' ELSE 'Standard' END AS tier FROM products
2|Counting|Return the number of products.|SELECT COUNT(*) AS items FROM products
2|Range and mean|Show minimum, maximum and average product prices in one row.|SELECT MIN(price), MAX(price), AVG(price) FROM products
2|Group counts|Count products by category, sorted by category.|SELECT category, COUNT(*) AS items FROM products GROUP BY category ORDER BY category
2|Group filters|Return categories with multiple products and their counts.|SELECT category, COUNT(*) AS items FROM products GROUP BY category HAVING COUNT(*)>1
2|Null-aware counts|Count all sales and then only those with a known buyer.|SELECT COUNT(*), COUNT(buyer) FROM sales
2|Sum quantities|Show product IDs and total units sold in ID order.|SELECT product_id, SUM(qty) AS units FROM sales GROUP BY product_id ORDER BY product_id
2|Filter before grouping|For prices above 50, list each category and its highest price, sorted by category.|SELECT category, MAX(price) FROM products WHERE price>50 GROUP BY category ORDER BY category
3|Match by key|Show sale ID and matching product name in sale order.|SELECT s.id, p.name FROM sales s JOIN products p ON p.id=s.product_id ORDER BY s.id
3|Keep unmatched products|Show every product name with its sale IDs, including unsold items. Sort by product then sale ID.|SELECT p.name, s.id FROM products p LEFT JOIN sales s ON s.product_id=p.id ORDER BY p.id,s.id
3|Find unsold stock|List names of products without a sale.|SELECT p.name FROM products p LEFT JOIN sales s ON p.id=s.product_id WHERE s.id IS NULL
3|Pair items|List unique pairs of product names in the same category, lower ID first. Sort by the two IDs.|SELECT a.name,b.name FROM products a JOIN products b ON a.category=b.category AND a.id<b.id ORDER BY a.id,b.id
3|Cross join|Show every ordered pair of names from the first two products, ordered by both IDs.|SELECT a.name,b.name FROM products a CROSS JOIN products b WHERE a.id<=2 AND b.id<=2 ORDER BY a.id,b.id
3|Quantity times price|Show each sale ID and its total cost, ordered by sale ID.|SELECT s.id,p.price*s.qty AS amount FROM sales s JOIN products p ON p.id=s.product_id ORDER BY s.id
3|Count matching rows|List names and sale counts including zero, in product ID order.|SELECT p.name,COUNT(s.id) AS orders FROM products p LEFT JOIN sales s ON s.product_id=p.id GROUP BY p.id ORDER BY p.id
4|Scalar subquery|Find product names priced above the overall average.|SELECT name FROM products WHERE price>(SELECT AVG(price) FROM products)
4|Category maximum|List each product priced highest in its category, in ID order.|SELECT name FROM products p WHERE price=(SELECT MAX(price) FROM products x WHERE x.category=p.category) ORDER BY id
4|Exists|List product names that have sold at least once.|SELECT name FROM products p WHERE EXISTS (SELECT 1 FROM sales s WHERE s.product_id=p.id)
4|Not exists|List products never purchased by Mira, names only.|SELECT name FROM products p WHERE NOT EXISTS (SELECT 1 FROM sales s WHERE s.product_id=p.id AND buyer='Mira')
4|Nested membership|Return the names of products with a single sale of at least three units.|SELECT name FROM products WHERE id IN (SELECT product_id FROM sales WHERE qty>=3)
4|Derived table|Show the largest number of products in any one category.|SELECT MAX(n) FROM (SELECT COUNT(*) AS n FROM products GROUP BY category)
5|Named result|Use a named result for products under 70 and return names in alphabetical order.|WITH budget AS (SELECT * FROM products WHERE price<70) SELECT name FROM budget ORDER BY name
5|Recursive sequence|Generate integers from 1 through 6 in order.|WITH RECURSIVE numbers(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM numbers WHERE n<6) SELECT n FROM numbers
5|Union|List distinct product IDs appearing in either table, lowest first.|SELECT id FROM products UNION SELECT product_id FROM sales ORDER BY 1
5|Union all|Combine product IDs and sold product IDs with duplicates, lowest first.|SELECT id FROM products UNION ALL SELECT product_id FROM sales ORDER BY 1
5|Intersection|Show the IDs in both the catalog and sales, ascending.|SELECT id FROM products INTERSECT SELECT product_id FROM sales ORDER BY 1
5|Difference|Return product IDs absent from sales, ascending.|SELECT id FROM products EXCEPT SELECT product_id FROM sales ORDER BY 1
6|Row numbers|Number product names from highest to lowest price, returning name and position.|SELECT name, ROW_NUMBER() OVER (ORDER BY price DESC) AS position FROM products ORDER BY price DESC
6|Rank with ties|Return sale IDs and quantity ranks with gaps. Sort by descending quantity then ID.|SELECT id,RANK() OVER (ORDER BY qty DESC) AS position FROM sales ORDER BY qty DESC,id
6|Dense rank|Return sale IDs and quantity ranks without gaps. Sort by descending quantity then ID.|SELECT id,DENSE_RANK() OVER (ORDER BY qty DESC) AS position FROM sales ORDER BY qty DESC,id
6|Partitions|Show each product name with the average price in its category, in ID order.|SELECT name,AVG(price) OVER (PARTITION BY category) AS mean FROM products ORDER BY id
6|Running total|Show sale IDs and cumulative units in ID order.|SELECT id,SUM(qty) OVER (ORDER BY id) AS units FROM sales ORDER BY id
6|Previous price|Show each name and the preceding price in product ID order.|SELECT name,LAG(price) OVER (ORDER BY id) AS previous FROM products ORDER BY id
6|Moving average|Show each sale ID and average units over the current and preceding sale, ordered by ID.|SELECT id,AVG(qty) OVER (ORDER BY id ROWS BETWEEN 1 PRECEDING AND CURRENT ROW) AS mean FROM sales ORDER BY id
7|Uppercase|Show each product name in uppercase.|SELECT UPPER(name) FROM products
7|Text length|Show names and character counts.|SELECT name,LENGTH(name) AS letters FROM products
7|Substrings|Return the first three characters of each product name.|SELECT SUBSTR(name,1,3) FROM products
7|Fallback values|Show sale IDs and buyers using Guest for missing names.|SELECT id,COALESCE(buyer,'Guest') FROM sales
7|Discounts|Return names and prices after 15 percent off rounded to two decimal places.|SELECT name,ROUND(price*0.85,2) AS discounted FROM products
8|Pagination|Show the next two names after skipping the first two in alphabetical order.|SELECT name FROM products ORDER BY name LIMIT 2 OFFSET 2
8|Conditional totals|Return the number of products priced under 60, then those priced 60 or higher.|SELECT SUM(CASE WHEN price<60 THEN 1 ELSE 0 END),SUM(CASE WHEN price>=60 THEN 1 ELSE 0 END) FROM products
8|Best seller|Find the product name with the most units sold and its total, breaking ties by lowest ID.|SELECT p.name,SUM(s.qty) AS units FROM products p JOIN sales s ON s.product_id=p.id GROUP BY p.id ORDER BY units DESC,p.id LIMIT 1
8|Customer spend|Return known buyers and total spend, highest first.|SELECT buyer,SUM(qty*price) AS spend FROM sales s JOIN products p ON p.id=s.product_id WHERE buyer IS NOT NULL GROUP BY buyer ORDER BY spend DESC
8|Revenue by category|Show categories with sales and their revenue, highest first.|SELECT category,SUM(qty*price) AS revenue FROM products p JOIN sales s ON p.id=s.product_id GROUP BY category ORDER BY revenue DESC`
    .split("\n")
    .map((s) => s.split("|"));
if (typeof module !== "undefined") module.exports = course;
